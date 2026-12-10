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
    public class ExportsController : ControllerBase
    {
        private readonly WarehouseTransactionDbContext _context;
        private readonly ProductServiceClient _productClient;
        private readonly InventoryServiceClient _inventoryClient;

        public ExportsController(
            WarehouseTransactionDbContext context,
            ProductServiceClient productClient,
            InventoryServiceClient inventoryClient)
        {
            _context = context;
            _productClient = productClient;
            _inventoryClient = inventoryClient;
        }

        // GET: api/Exports
        [HttpGet]
        public async Task<IActionResult> GetExports()
        {
            var receipts = await _context.ExportReceipts
                .Include(r => r.ExportDetails)
                    .ThenInclude(d => d.Allocations)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new
                {
                    r.ExportReceiptId,
                    r.ReceiptCode,
                    r.Recipient,
                    r.Purpose,
                    r.Status,
                    r.CreatedAt,
                    r.CompletedAt,
                    Details = r.ExportDetails.Select(d => new
                    {
                        d.ExportDetailId,
                        d.ProductId,
                        d.Quantity,
                        d.Status,
                        Allocations = d.Allocations.Select(a => new
                        {
                            a.LotId,
                            a.Quantity
                        })
                    })
                })
                .ToListAsync();

            return Ok(receipts);
        }

        // GET: api/Exports/1
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetExportById(int id)
        {
            var receipt = await _context.ExportReceipts
                .Include(r => r.ExportDetails)
                    .ThenInclude(d => d.Allocations)
                .FirstOrDefaultAsync(r => r.ExportReceiptId == id);

            if (receipt == null)
                return NotFound("Export receipt not found.");

            return Ok(new
            {
                receipt.ExportReceiptId,
                receipt.ReceiptCode,
                receipt.Recipient,
                receipt.Purpose,
                receipt.Status,
                receipt.CreatedAt,
                receipt.CompletedAt,
                Details = receipt.ExportDetails.Select(d => new
                {
                    d.ExportDetailId,
                    d.ProductId,
                    d.Quantity,
                    d.Status,
                    Allocations = d.Allocations.Select(a => new
                    {
                        a.LotId,
                        a.Quantity
                    })
                })
            });
        }

        // POST: api/Exports
        [HttpPost]
        public async Task<IActionResult> CreateExport(
            CreateExportReceiptDto dto)
        {
            // 1. Validate request
            if (dto.Details == null ||
                dto.Details.Count == 0 ||
                dto.Details.Any(d =>
                    d.ProductId <= 0 ||
                    d.Quantity <= 0 ||
                    d.Allocations == null ||
                    d.Allocations.Count == 0 ||
                    d.Allocations.Any(a =>
                        a.LotId <= 0 ||
                        a.Quantity <= 0) ||
                    d.Allocations.Sum(a => a.Quantity) != d.Quantity))
            {
                return BadRequest("Invalid export information.");
            }

            // 2. Validate all products
            foreach (var detail in dto.Details)
            {
                ProductInfoDto? product;

                try
                {
                    product = await _productClient.GetProductAsync(
                        detail.ProductId);
                }
                catch (HttpRequestException ex)
                    when (ex.StatusCode == HttpStatusCode.NotFound)
                {
                    return BadRequest(
                        $"Product {detail.ProductId} does not exist.");
                }
                catch (Exception ex) when (
                    ex is HttpRequestException ||
                    ex is TaskCanceledException)
                {
                    return StatusCode(503,
                        "ProductService is unavailable.");
                }

                if (product == null || product.Status != "Active")
                {
                    return BadRequest(
                        $"Product {detail.ProductId} does not exist or is inactive.");
                }
            }

            // 3. Create failed export receipt
            var receipt = new ExportReceipt
            {
                ReceiptCode = $"EXP-{Guid.NewGuid().ToString("N")[..20]}",
                Recipient = dto.Recipient,
                Purpose = dto.Purpose,
                Status = "Pending",
                CreatedAt = DateTime.Now,

                ExportDetails = dto.Details.Select(d => new ExportDetail
                {
                    ProductId = d.ProductId,
                    Quantity = d.Quantity,
                    Status = "Failed",

                    Allocations = d.Allocations.Select(a =>
                        new ExportDetailAllocation
                        {
                            LotId = a.LotId,
                            Quantity = a.Quantity
                        }).ToList()

                }).ToList()
            };

            _context.ExportReceipts.Add(receipt);

            await _context.SaveChangesAsync();

            // 4. Process each export detail independently
            for (int i = 0; i < receipt.ExportDetails.Count; i++)
            {
                var detail = receipt.ExportDetails[i];

                var request = new ExportStockRequest
                {
                    ProductId = detail.ProductId,
                    ExportDetailId = detail.ExportDetailId,
                    Allocations = dto.Details[i].Allocations
                };

                try
                {
                    using var response =
                        await _inventoryClient.ExportStockAsync(request);

                    if (response.IsSuccessStatusCode)
                    {
                        // Inventory operation succeeded
                        detail.Status = "Completed";
                    }
                    else
                    {
                        var error = await response.Content.ReadAsStringAsync();

                        if ((int)response.StatusCode >= 400 &&
                            (int)response.StatusCode < 500)
                        {
                            // Definitive client-side failure
                            detail.Status = "Failed";
                        }
                        else
                        {
                            // Server-side error: operation outcome may be unknown
                            detail.Status = "Failed";
                        }
                    }
                }
                catch (Exception ex) when (
                    ex is HttpRequestException ||
                    ex is TaskCanceledException)
                {
                    // Timeout/network error:
                    // Verify actual inventory status before retrying.
                    detail.Status = "Failed";
                }

                // Save each detail immediately
                await _context.SaveChangesAsync();
            }

            // 5. Update receipt status
            bool allCompleted = receipt.ExportDetails
                .All(d => d.Status == "Completed");

            bool allFailed = receipt.ExportDetails
                .All(d => d.Status == "Failed");

            if (allCompleted)
            {
                receipt.Status = "Completed";
                receipt.CompletedAt = DateTime.Now;
            }
            else if (allFailed)
            {
                receipt.Status = "Failed";
                receipt.CompletedAt = null;
            }
            else
            {
                receipt.Status = "Pending";
                receipt.CompletedAt = null;
            }

            await _context.SaveChangesAsync();

            // 6. Return result
            return CreatedAtAction(
                nameof(GetExportById),
                new { id = receipt.ExportReceiptId },
                new
                {
                    message = receipt.Status switch
                    {
                        "Completed" => "Export completed successfully.",
                        "Failed" => "Export failed. No products were exported.",
                        "Pending" => "Export partially processed. Some details need further handling.",
                        _ => "Export processed."
                    },
                    receipt.ExportReceiptId,
                    receipt.ReceiptCode,
                    receipt.Recipient,
                    receipt.Purpose,
                    receipt.Status,
                    receipt.CreatedAt,
                    receipt.CompletedAt,
                    Details = receipt.ExportDetails.Select(d => new
                    {
                        d.ExportDetailId,
                        d.ProductId,
                        d.Quantity,
                        d.Status
                    })
                });
        }
        // POST: api/Exports/11/retry
        [HttpPost("{id:int}/retry")]
        public async Task<IActionResult> RetryExport(
            int id,
            [FromBody] RetryExportDto dto)
        {
            // 1. Find receipt and allocations
            var receipt = await _context.ExportReceipts
                .Include(r => r.ExportDetails)
                    .ThenInclude(d => d.Allocations)
                .FirstOrDefaultAsync(r => r.ExportReceiptId == id);

            if (receipt == null)
                return NotFound("Export receipt not found.");

            if (receipt.Status != "Pending")
                return BadRequest(
                    "Only pending export receipts can be retried.");

            if (dto == null || dto.Details == null || !dto.Details.Any())
                return BadRequest("Retry details are required.");

            // 2. Validate requested detail IDs
            if (dto.Details.Any(d => d.ExportDetailId <= 0))
                return BadRequest("Invalid export detail ID.");

            if (dto.Details
                .GroupBy(d => d.ExportDetailId)
                .Any(g => g.Count() > 1))
                return BadRequest("Duplicate export detail IDs.");

            var errors = new List<string>();

            foreach (var adjustment in dto.Details)
            {
                var detail = receipt.ExportDetails
                    .FirstOrDefault(d =>
                        d.ExportDetailId == adjustment.ExportDetailId);

                if (detail == null)
                    return BadRequest(
                        $"Detail {adjustment.ExportDetailId} does not belong to this receipt.");

                // Only failed details can be adjusted and retried
                if (detail.Status != "Failed")
                    return BadRequest(
                        $"Detail {detail.ExportDetailId} is not in Failed status.");

                // 3. Validate new quantity and allocations
                if (adjustment.Quantity <= 0)
                    return BadRequest(
                        $"Invalid quantity for detail {detail.ExportDetailId}.");

                if (adjustment.Allocations == null ||
                    !adjustment.Allocations.Any())
                    return BadRequest(
                        $"Allocations are required for detail {detail.ExportDetailId}.");

                if (adjustment.Allocations.Any(a =>
                    a.LotId <= 0 || a.Quantity <= 0))
                    return BadRequest(
                        $"Invalid lot allocation for detail {detail.ExportDetailId}.");

                int allocatedQuantity = adjustment.Allocations.Sum(a => a.Quantity);

                if (allocatedQuantity != adjustment.Quantity)
                    return BadRequest(
                        $"Detail {detail.ExportDetailId}: allocation quantity must equal export quantity.");

                // 4. Check actual InventoryService status first
                try
                {
                    var inventoryStatus =
                        await _inventoryClient.GetExportStatusAsync(
                            detail.ExportDetailId);

                    if (inventoryStatus == null)
                    {
                        errors.Add(
                            $"Cannot verify detail {detail.ExportDetailId}.");
                        continue;
                    }

                    if (inventoryStatus.IsReversed)
                    {
                        errors.Add(
                            $"Detail {detail.ExportDetailId} has already been reversed.");
                        continue;
                    }

                    // Already exported: never apply new adjustments
                    if (inventoryStatus.IsExported)
                    {
                        detail.Status = "Completed";
                        await _context.SaveChangesAsync();
                        continue;
                    }

                    // 5. Save new quantity and allocations
                    detail.Quantity = adjustment.Quantity;

                    detail.Allocations.Clear();

                    foreach (var allocation in adjustment.Allocations)
                    {
                        detail.Allocations.Add(
                            new ExportDetailAllocation
                            {
                                ExportDetailId = detail.ExportDetailId,
                                LotId = allocation.LotId,
                                Quantity = allocation.Quantity
                            });
                    }

                    // Save before calling InventoryService.
                    // If timeout happens, next retry can check actual status.
                    await _context.SaveChangesAsync();

                    // 6. Call InventoryService
                    var request = new ExportStockRequest
                    {
                        ProductId = detail.ProductId,
                        ExportDetailId = detail.ExportDetailId,
                        Allocations = adjustment.Allocations.Select(a =>
                            new LotAllocationDto
                            {
                                LotId = a.LotId,
                                Quantity = a.Quantity
                            }).ToList()
                    };

                    using var response =
                        await _inventoryClient.ExportStockAsync(request);

                    if (response.IsSuccessStatusCode)
                    {
                        detail.Status = "Completed";
                    }
                    else
                    {
                        var error =
                            await response.Content.ReadAsStringAsync();

                        errors.Add(
                            $"Detail {detail.ExportDetailId}: {error}");
                    }
                }
                catch (Exception ex) when (
                    ex is HttpRequestException ||
                    ex is TaskCanceledException)
                {
                    errors.Add(
                        $"Detail {detail.ExportDetailId}: InventoryService unavailable or timeout.");
                }

                await _context.SaveChangesAsync();
            }

            // 7. Update receipt status
            bool allCompleted = receipt.ExportDetails
                .All(d => d.Status == "Completed");

            if (allCompleted)
            {
                receipt.Status = "Completed";
                receipt.CompletedAt = DateTime.Now;
            }
            else
            {
                receipt.Status = "Pending";
                receipt.CompletedAt = null;
            }

            await _context.SaveChangesAsync();

            // 8. Return result
            return Ok(new
            {
                message = receipt.Status == "Completed"
                    ? "Export retry completed successfully."
                    : "Export retry partially processed. Some details need further handling.",

                receipt.ExportReceiptId,
                receipt.ReceiptCode,
                receipt.Status,
                errors,

                Details = receipt.ExportDetails.Select(d => new
                {
                    d.ExportDetailId,
                    d.ProductId,
                    d.Quantity,
                    d.Status,
                    Allocations = d.Allocations.Select(a => new
                    {
                        a.LotId,
                        a.Quantity
                    })
                })
            });
        }
        // POST: api/Exports/1004/rollback
        [HttpPost("{id:int}/rollback")]
        public async Task<IActionResult> RollbackExport(int id)
        {
            // 1. Find export receipt
            var receipt = await _context.ExportReceipts
                .Include(r => r.ExportDetails)
                .FirstOrDefaultAsync(r => r.ExportReceiptId == id);

            if (receipt == null)
                return NotFound("Export receipt not found.");

            if (receipt.Status == "Failed")
                return BadRequest("Cannot reverse a failed export receipt.");

            if (receipt.Status == "Reversed")
                return Conflict("This export receipt has already been reversed.");

            // 2. Check and rollback each detail
            var errors = new List<string>();

            foreach (var detail in receipt.ExportDetails)
            {
                try
                {
                    // Check actual inventory status first
                    var inventoryStatus =
                        await _inventoryClient.GetExportStatusAsync(
                            detail.ExportDetailId);

                    if (inventoryStatus == null)
                    {
                        errors.Add(
                            $"Cannot get inventory status for detail {detail.ExportDetailId}.");
                        continue;
                    }

                    // Already reversed: do not rollback again
                    if (inventoryStatus.IsReversed)
                    {
                        detail.Status = "Reversed";
                        await _context.SaveChangesAsync();
                        continue;
                    }

                    // Never exported: mark as Failed
                    if (!inventoryStatus.IsExported)
                    {
                        detail.Status = "Failed";
                        await _context.SaveChangesAsync();
                        continue;
                    }

                    // Exported but not reversed: rollback now
                    using var response =
                        await _inventoryClient.RollbackExportAsync(
                            detail.ExportDetailId);

                    if (response.IsSuccessStatusCode)
                    {
                        detail.Status = "Reversed";
                        await _context.SaveChangesAsync();
                    }
                    else
                    {
                        var error =
                            await response.Content.ReadAsStringAsync();

                        // If another request already reversed it,
                        // verify the actual inventory status again.
                        if (response.StatusCode == HttpStatusCode.Conflict)
                        {
                            var updatedStatus =
                                await _inventoryClient.GetExportStatusAsync(
                                    detail.ExportDetailId);

                            if (updatedStatus?.IsReversed == true)
                            {
                                detail.Status = "Reversed";
                                await _context.SaveChangesAsync();
                                continue;
                            }
                        }

                        errors.Add(
                            $"Detail {detail.ExportDetailId}: {error}");
                    }
                }
                catch (Exception ex) when (
                    ex is HttpRequestException ||
                    ex is TaskCanceledException)
                {
                    // Do not assume rollback failed after a timeout.
                    // Keep the detail unchanged and verify on the next attempt.
                    errors.Add(
                        $"Detail {detail.ExportDetailId}: InventoryService unavailable or timeout.");
                }
            }

            // 3. Update receipt status
            if (errors.Count == 0)
            {
                receipt.Status = "Reversed";
                receipt.CompletedAt = null;

                await _context.SaveChangesAsync();

                return Ok(new
                {
                    message = "Export receipt reversed successfully.",
                    receipt.ExportReceiptId,
                    receipt.Status,
                    Details = receipt.ExportDetails.Select(d => new
                    {
                        d.ExportDetailId,
                        d.ProductId,
                        d.Quantity,
                        d.Status
                    })
                });
            }

            // Some details could not be verified or reversed
            receipt.Status = "Pending";
            await _context.SaveChangesAsync();

            return StatusCode(503, new
            {
                message = "Rollback partially processed. Some details need further handling.",
                receipt.ExportReceiptId,
                receipt.Status,
                errors,
                Details = receipt.ExportDetails.Select(d => new
                {
                    d.ExportDetailId,
                    d.ProductId,
                    d.Quantity,
                    d.Status
                })
            });
        }
    }
}
