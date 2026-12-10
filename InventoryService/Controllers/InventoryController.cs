using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Data;
using InventoryService.Data;
using InventoryService.Models;
using InventoryService.DTOs;
using Microsoft.AspNetCore.Authorization;

namespace InventoryService.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class InventoryController : ControllerBase
    {
        private readonly InventoryDbContext _context;

        public InventoryController(InventoryDbContext context)
        {
            _context = context;
        }

        // GET: api/Inventory
        // Get all inventory balances
        [HttpGet]
        public async Task<IActionResult> GetInventory()
        {
            var inventory = await _context.InventoryBalances
                .ToListAsync();

            return Ok(inventory);
        }

        // GET: api/Inventory/1
        // Get inventory balance by ProductId
        [HttpGet("{productId:int}")]
        public async Task<IActionResult> GetInventoryByProduct(int productId)
        {
            var inventory = await _context.InventoryBalances
                .FindAsync(productId);

            if (inventory == null)
                return NotFound("Inventory not found.");

            return Ok(inventory);
        }

        // GET: api/Inventory/1/lots
        // Get all lots of a product
        [HttpGet("{productId:int}/lots")]
        public async Task<IActionResult> GetProductLots(int productId)
        {
            var lots = await _context.InventoryLots
                .Where(l => l.ProductId == productId)
                .OrderBy(l => l.CreatedAt)
                .Select(l => new InventoryLotDto
                {
                    LotId = l.LotId,
                    ProductId = l.ProductId,
                    ImportReceiptId = l.ImportReceiptId,
                    ImportDetailId = l.ImportDetailId,
                    Quantity = l.Quantity,
                    RemainingQuantity = l.RemainingQuantity,
                    UnitCost = l.UnitCost,
                    CreatedAt = l.CreatedAt
                })
                .ToListAsync();

            return Ok(lots);
        }

        // GET: api/Inventory/transactions
        // Get stock transaction history
        [HttpGet("transactions")]
        public async Task<IActionResult> GetTransactions()
        {
            var transactions = await _context.StockTransactions
                .OrderByDescending(t => t.CreatedAt)
                .ToListAsync();

            return Ok(transactions);
        }

        // GET: api/Inventory/export-status/1007
        [HttpGet("export-status/{exportDetailId:int}")]
        public async Task<IActionResult> GetExportStatus(int exportDetailId)
        {
            if (exportDetailId <= 0)
                return BadRequest("Invalid export detail ID.");

            var allocations = await _context.InventoryLotAllocations
                .Where(a => a.ExportDetailId == exportDetailId)
                .Select(a => new
                {
                    a.LotId,
                    a.Quantity
                })
                .ToListAsync();

            var exportTransaction = await _context.StockTransactions
                .AnyAsync(t =>
                    t.TransactionType == "Export" &&
                    t.ReferenceId == exportDetailId.ToString());

            var reversalTransaction = await _context.StockTransactions
                .AnyAsync(t =>
                    t.TransactionType == "ExportReversal" &&
                    t.ReferenceId == exportDetailId.ToString());

            return Ok(new
            {
                exportDetailId,
                isExported = exportTransaction,
                isReversed = reversalTransaction,
                allocations
            });
        }

        // POST: api/Inventory/export/1007/rollback
        [HttpPost("export/{exportDetailId:int}/rollback")]
        public async Task<IActionResult> RollbackExport(int exportDetailId)
        {
            if (exportDetailId <= 0)
                return BadRequest("Invalid export detail ID.");

            await using var transaction =
                await _context.Database.BeginTransactionAsync(
                    IsolationLevel.Serializable);

            try
            {
                // 1. Check whether this export was already reversed
                var alreadyReversed = await _context.StockTransactions
                    .AnyAsync(t =>
                        t.TransactionType == "ExportReversal" &&
                        t.ReferenceId == exportDetailId.ToString());

                if (alreadyReversed)
                    return Conflict("This export detail has already been reversed.");

                // 2. Get original lot allocations
                var allocations = await _context.InventoryLotAllocations
                    .Where(a => a.ExportDetailId == exportDetailId)
                    .ToListAsync();

                if (allocations.Count == 0)
                    return BadRequest("This export detail has not been processed.");

                // 3. Get all affected lots
                var lotIds = allocations
                    .Select(a => a.LotId)
                    .Distinct()
                    .ToList();

                var lots = await _context.InventoryLots
                    .Where(l => lotIds.Contains(l.LotId))
                    .ToListAsync();

                if (lots.Count != lotIds.Count)
                    return BadRequest("One or more original inventory lots were not found.");

                var productIds = lots
                    .Select(l => l.ProductId)
                    .Distinct()
                    .ToList();

                if (productIds.Count != 1)
                    return BadRequest("Invalid export allocation data.");

                int productId = productIds[0];

                // 4. Get inventory balance
                var balance = await _context.InventoryBalances
                    .FindAsync(productId);

                if (balance == null)
                    return BadRequest("Inventory balance not found.");

                // 5. Restore quantities to the original lots
                int totalQuantity = allocations.Sum(a => a.Quantity);

                foreach (var allocation in allocations)
                {
                    var lot = lots.First(l => l.LotId == allocation.LotId);

                    lot.RemainingQuantity += allocation.Quantity;
                }

                // 6. Restore aggregate inventory balance
                balance.Quantity += totalQuantity;
                balance.UpdatedAt = DateTime.Now;

                // 7. Record reversal transaction
                var stockTransaction = new StockTransaction
                {
                    ProductId = productId,
                    TransactionType = "ExportReversal",
                    QuantityChange = totalQuantity,
                    ReferenceId = exportDetailId.ToString(),
                    CreatedAt = DateTime.Now
                };

                _context.StockTransactions.Add(stockTransaction);

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Export reversed successfully.",
                    exportDetailId,
                    productId,
                    restoredQuantity = totalQuantity,
                    balance
                });
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // POST: api/Inventory/import
        // Import stock and create a new lot
        [HttpPost("import")]
        public async Task<IActionResult> ImportStock(ImportStockBatchDto dto)
        {
            // 1. Validate request
            if (dto.Details == null || !dto.Details.Any())
                return BadRequest("Import details cannot be empty.");

            foreach (var detail in dto.Details)
            {
                if (detail.ProductId <= 0 ||
                    detail.ImportReceiptId <= 0 ||
                    detail.ImportDetailId <= 0 ||
                    detail.Quantity <= 0 ||
                    detail.UnitCost < 0)
                {
                    return BadRequest("Invalid import information.");
                }
            }

            // Không cho phép một ImportDetail xuất hiện nhiều lần trong cùng request
            var duplicateDetails = dto.Details
                .GroupBy(d => new { d.ImportReceiptId, d.ImportDetailId })
                .Any(g => g.Count() > 1);

            if (duplicateDetails)
                return BadRequest("Duplicate import details in request.");

            await using var transaction =
                await _context.Database.BeginTransactionAsync(
                    IsolationLevel.Serializable);

            try
            {
                // 2. Kiểm tra toàn bộ chi tiết đã được nhập trước đó chưa
                foreach (var detail in dto.Details)
                {
                    var alreadyImported = await _context.InventoryLots.AnyAsync(l =>
                        l.ImportReceiptId == detail.ImportReceiptId &&
                        l.ImportDetailId == detail.ImportDetailId);

                    if (alreadyImported)
                    {
                        await transaction.RollbackAsync();

                        return Conflict(
                            $"Import detail {detail.ImportDetailId} has already been processed.");
                    }
                }

                // 3. Lấy các số dư tồn kho hiện tại
                var productIds = dto.Details
                    .Select(d => d.ProductId)
                    .Distinct()
                    .ToList();

                var balances = await _context.InventoryBalances
                    .Where(b => productIds.Contains(b.ProductId))
                    .ToDictionaryAsync(b => b.ProductId);

                // 4. Cập nhật tồn kho và tạo dữ liệu cho từng chi tiết
                foreach (var detail in dto.Details)
                {
                    if (!balances.TryGetValue(detail.ProductId, out var balance))
                    {
                        balance = new InventoryBalance
                        {
                            ProductId = detail.ProductId,
                            Quantity = 0,
                            UpdatedAt = DateTime.Now
                        };

                        balances.Add(detail.ProductId, balance);
                        _context.InventoryBalances.Add(balance);
                    }

                    balance.Quantity += detail.Quantity;
                    balance.UpdatedAt = DateTime.Now;

                    var lot = new InventoryLot
                    {
                        ProductId = detail.ProductId,
                        ImportReceiptId = detail.ImportReceiptId,
                        ImportDetailId = detail.ImportDetailId,
                        Quantity = detail.Quantity,
                        RemainingQuantity = detail.Quantity,
                        UnitCost = detail.UnitCost,
                        CreatedAt = DateTime.Now
                    };

                    _context.InventoryLots.Add(lot);

                    var stockTransaction = new StockTransaction
                    {
                        ProductId = detail.ProductId,
                        TransactionType = "Import",
                        QuantityChange = detail.Quantity,
                        ReferenceId = detail.ImportReceiptId.ToString(),
                        CreatedAt = DateTime.Now
                    };

                    _context.StockTransactions.Add(stockTransaction);
                }

                // 5. Lưu tất cả cùng lúc
                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Import batch completed successfully.",
                    importReceiptId = dto.Details.First().ImportReceiptId,
                    totalDetails = dto.Details.Count,
                    lots = dto.Details.Select(d => new
                    {
                        d.ProductId,
                        d.ImportDetailId,
                        d.Quantity,
                        d.UnitCost
                    }),
                    balances = balances.Values.Select(b => new
                    {
                        b.ProductId,
                        b.Quantity
                    })
                });
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        // POST: api/Inventory/export
        // Export stock using manually selected lots
        [HttpPost("export")]
        public async Task<IActionResult> ExportStock(ExportStockDto dto)
        {
            if (dto.ProductId <= 0 ||
                dto.ExportDetailId <= 0 ||
                dto.Allocations == null ||
                dto.Allocations.Count == 0 ||
                dto.Allocations.Any(a => a.LotId <= 0 || a.Quantity <= 0))
            {
                return BadRequest("Invalid export information.");
            }

            // Combine allocations if the same lot is selected more than once
            var allocations = dto.Allocations
                .GroupBy(a => a.LotId)
                .Select(g => new
                {
                    LotId = g.Key,
                    Quantity = g.Sum(a => a.Quantity)
                })
                .ToList();

            var totalQuantity = allocations.Sum(a => a.Quantity);

            await using var transaction =
                await _context.Database.BeginTransactionAsync(
                    IsolationLevel.Serializable);

            try
            {
                // Prevent duplicate export requests
                var alreadyExported = await _context.InventoryLotAllocations
                    .AnyAsync(a => a.ExportDetailId == dto.ExportDetailId);

                if (alreadyExported)
                    return Conflict("This export detail has already been processed.");

                // Check inventory balance
                var balance = await _context.InventoryBalances
                    .FindAsync(dto.ProductId);

                if (balance == null || balance.Quantity < totalQuantity)
                    return BadRequest("Insufficient inventory quantity.");

                // Check and update each selected lot
                foreach (var allocation in allocations)
                {
                    var lot = await _context.InventoryLots
                        .FirstOrDefaultAsync(l =>
                            l.LotId == allocation.LotId &&
                            l.ProductId == dto.ProductId);

                    if (lot == null)
                        return BadRequest(
                            $"Lot {allocation.LotId} does not belong to this product.");

                    if (lot.RemainingQuantity < allocation.Quantity)
                        return BadRequest(
                            $"Insufficient quantity in lot {allocation.LotId}.");

                    lot.RemainingQuantity -= allocation.Quantity;

                    // Record lot allocation
                    var lotAllocation = new InventoryLotAllocation
                    {
                        LotId = allocation.LotId,
                        ExportDetailId = dto.ExportDetailId,
                        Quantity = allocation.Quantity,
                        CreatedAt = DateTime.Now
                    };

                    _context.InventoryLotAllocations.Add(lotAllocation);
                }

                // Update total inventory balance
                balance.Quantity -= totalQuantity;
                balance.UpdatedAt = DateTime.Now;

                // Record stock transaction
                var stockTransaction = new StockTransaction
                {
                    ProductId = dto.ProductId,
                    TransactionType = "Export",
                    QuantityChange = -totalQuantity,
                    ReferenceId = dto.ExportDetailId.ToString(),
                    CreatedAt = DateTime.Now
                };

                _context.StockTransactions.Add(stockTransaction);

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                return Ok(new
                {
                    message = "Export completed successfully.",
                    productId = dto.ProductId,
                    totalQuantity,
                    balance
                });
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }
        }
    }
}
