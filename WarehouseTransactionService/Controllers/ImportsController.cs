using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Net;
using WarehouseTransactionService.Data;
using WarehouseTransactionService.Models;
using WarehouseTransactionService.DTOs;
using WarehouseTransactionService.Services;
using Microsoft.AspNetCore.Authorization;

namespace WarehouseTransactionService.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ImportsController : ControllerBase
    {
        private readonly WarehouseTransactionDbContext _context;
        private readonly ProductServiceClient _productClient;
        private readonly SupplierServiceClient _supplierClient;
        private readonly InventoryServiceClient _inventoryClient;

        public ImportsController(
            WarehouseTransactionDbContext context,
            ProductServiceClient productClient,
            SupplierServiceClient supplierClient,
            InventoryServiceClient inventoryClient)
        {
            _context = context;
            _productClient = productClient;
            _supplierClient = supplierClient;
            _inventoryClient = inventoryClient;
        }

        // GET: api/Imports
        [HttpGet]
        public async Task<IActionResult> GetImports()
        {
            var receipts = await _context.ImportReceipts
                .Include(r => r.ImportDetails)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new
                {
                    r.ImportReceiptId,
                    r.ReceiptCode,
                    r.SupplierId,
                    r.Status,
                    r.CreatedAt,
                    r.CompletedAt,
                    Details = r.ImportDetails.Select(d => new
                    {
                        d.ImportDetailId,
                        d.ProductId,
                        d.Quantity,
                        d.UnitCost
                    })
                })
                .ToListAsync();

            return Ok(receipts);
        }

        // GET: api/Imports/1
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetImportById(int id)
        {
            var receipt = await _context.ImportReceipts
                .Include(r => r.ImportDetails)
                .FirstOrDefaultAsync(r => r.ImportReceiptId == id);

            if (receipt == null)
                return NotFound("Import receipt not found.");

            return Ok(new
            {
                receipt.ImportReceiptId,
                receipt.ReceiptCode,
                receipt.SupplierId,
                receipt.Status,
                receipt.CreatedAt,
                receipt.CompletedAt,
                Details = receipt.ImportDetails.Select(d => new
                {
                    d.ImportDetailId,
                    d.ProductId,
                    d.Quantity,
                    d.UnitCost
                })
            });
        }

        // POST: api/Imports
        [HttpPost]
        public async Task<IActionResult> CreateImport(CreateImportReceiptDto dto)
        {
            // 1. Validate request
            if (dto.SupplierId <= 0 ||
                dto.Details == null ||
                dto.Details.Count == 0 ||
                dto.Details.Any(d =>
                    d.ProductId <= 0 ||
                    d.Quantity <= 0 ||
                    d.UnitCost < 0))
            {
                return BadRequest("Invalid import information.");
            }

            // 2. Create pending import receipt
            var receipt = new ImportReceipt
            {
                ReceiptCode = $"IMP-{Guid.NewGuid().ToString("N")[..20]}",
                SupplierId = dto.SupplierId,
                Status = "Pending",
                CreatedAt = DateTime.Now,
                ImportDetails = dto.Details.Select(d => new ImportDetail
                {
                    ProductId = d.ProductId,
                    Quantity = d.Quantity,
                    UnitCost = d.UnitCost
                }).ToList()
            };

            _context.ImportReceipts.Add(receipt);
            await _context.SaveChangesAsync();

            // 3. Validate supplier
            SupplierInfoDto? supplier;

            try
            {
                supplier = await _supplierClient.GetSupplierAsync(dto.SupplierId);
            }
            catch (HttpRequestException ex)
                when (ex.StatusCode == HttpStatusCode.NotFound)
            {
                receipt.Status = "Failed";
                receipt.FailureReason = "Supplier does not exist.";
                await _context.SaveChangesAsync();

                return BadRequest(new
                {
                    message = receipt.FailureReason,
                    importReceiptId = receipt.ImportReceiptId,
                    status = receipt.Status
                });
            }
            catch (Exception ex) when (
                ex is HttpRequestException ||
                ex is TaskCanceledException)
            {
                receipt.Status = "Failed";
                receipt.FailureReason = "SupplierService is unavailable.";
                await _context.SaveChangesAsync();

                return StatusCode(503, new
                {
                    message = receipt.FailureReason,
                    importReceiptId = receipt.ImportReceiptId,
                    status = receipt.Status
                });
            }

            if (supplier == null || supplier.Status != "Active")
            {
                receipt.Status = "Failed";
                receipt.FailureReason = "Supplier does not exist or is inactive.";
                await _context.SaveChangesAsync();

                return BadRequest(new
                {
                    message = receipt.FailureReason,
                    importReceiptId = receipt.ImportReceiptId,
                    status = receipt.Status
                });
            }

            // 4. Validate all products
            foreach (var detail in receipt.ImportDetails)
            {
                ProductInfoDto? product;

                try
                {
                    product = await _productClient.GetProductAsync(detail.ProductId);
                }
                catch (HttpRequestException ex)
                    when (ex.StatusCode == HttpStatusCode.NotFound)
                {
                    receipt.Status = "Failed";
                    receipt.FailureReason =
                        $"Product {detail.ProductId} does not exist.";

                    await _context.SaveChangesAsync();

                    return BadRequest(new
                    {
                        message = receipt.FailureReason,
                        importReceiptId = receipt.ImportReceiptId,
                        status = receipt.Status
                    });
                }
                catch (Exception ex) when (
                    ex is HttpRequestException ||
                    ex is TaskCanceledException)
                {
                    receipt.Status = "Failed";
                    receipt.FailureReason = "ProductService is unavailable.";

                    await _context.SaveChangesAsync();

                    return StatusCode(503, new
                    {
                        message = receipt.FailureReason,
                        importReceiptId = receipt.ImportReceiptId,
                        status = receipt.Status
                    });
                }

                if (product == null || product.Status != "Active")
                {
                    receipt.Status = "Failed";
                    receipt.FailureReason =
                        $"Product {detail.ProductId} does not exist or is inactive.";

                    await _context.SaveChangesAsync();

                    return BadRequest(new
                    {
                        message = receipt.FailureReason,
                        importReceiptId = receipt.ImportReceiptId,
                        status = receipt.Status
                    });
                }
            }

            // 5. Send all import details to InventoryService in one request
            var request = new ImportStockRequest
            {
                Details = receipt.ImportDetails.Select(detail =>
                    new ImportStockDetailRequest
                    {
                        ProductId = detail.ProductId,
                        ImportReceiptId = receipt.ImportReceiptId,
                        ImportDetailId = detail.ImportDetailId,
                        Quantity = detail.Quantity,
                        UnitCost = detail.UnitCost
                    }).ToList()
            };

            try
            {
                using var response = await _inventoryClient.ImportStockAsync(request);

                if (!response.IsSuccessStatusCode)
                {
                    var error = await response.Content.ReadAsStringAsync();

                    // Lỗi 4xx: request bị từ chối, không thực hiện nhập kho
                    if ((int)response.StatusCode >= 400 &&
                        (int)response.StatusCode < 500)
                    {
                        receipt.Status = "Failed";
                        receipt.FailureReason = error;

                        await _context.SaveChangesAsync();

                        return StatusCode((int)response.StatusCode, new
                        {
                            message = "Import batch failed. No inventory changes were made.",
                            importReceiptId = receipt.ImportReceiptId,
                            status = receipt.Status,
                            error
                        });
                    }

                    // Lỗi 5xx: chưa thể xác nhận InventoryService đã xử lý hay chưa
                    return StatusCode((int)response.StatusCode, new
                    {
                        message = "Could not confirm the inventory operation. Check its status before retrying.",
                        importReceiptId = receipt.ImportReceiptId,
                        status = "Pending",
                        error
                    });
                }
            }
            catch (Exception ex) when (
                ex is HttpRequestException ||
                ex is TaskCanceledException)
            {
                return StatusCode(503, new
                {
                    message = "Could not confirm the inventory operation. Check its status before retrying.",
                    importReceiptId = receipt.ImportReceiptId,
                    status = "Pending"
                });
            }

            // 6. Mark receipt as completed
            receipt.Status = "Completed";
            receipt.CompletedAt = DateTime.Now;
            receipt.FailureReason = null;

            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetImportById),
                new { id = receipt.ImportReceiptId },
                new
                {
                    message = "Import completed successfully.",
                    receipt.ImportReceiptId,
                    receipt.ReceiptCode,
                    receipt.SupplierId,
                    receipt.Status,
                    receipt.CreatedAt,
                    receipt.CompletedAt,
                    Details = receipt.ImportDetails.Select(d => new
                    {
                        d.ImportDetailId,
                        d.ProductId,
                        d.Quantity,
                        d.UnitCost
                    })
                });
        }
    }
}
