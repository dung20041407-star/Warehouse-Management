using System.Net.Http.Json;
using WarehouseTransactionService.DTOs;

namespace WarehouseTransactionService.Services
{
    public class InventoryServiceClient
    {
        private readonly HttpClient _httpClient;

        public InventoryServiceClient(HttpClient httpClient)
        {
            _httpClient = httpClient;
        }

        public async Task<HttpResponseMessage> ImportStockAsync(
            ImportStockRequest request)
        {
            return await _httpClient.PostAsJsonAsync(
                "/api/Inventory/import", request);
        }

        public async Task<HttpResponseMessage> ExportStockAsync(
            ExportStockRequest request)
        {
            return await _httpClient.PostAsJsonAsync(
                "/api/Inventory/export", request);
        }

        public async Task<List<InventoryLotInfoDto>?> GetProductLotsAsync(
            int productId)
        {
            return await _httpClient.GetFromJsonAsync<List<InventoryLotInfoDto>>(
                $"/api/Inventory/{productId}/lots");
        }

        // Kiểm tra trạng thái xuất kho
        public async Task<ExportStatusDto?> GetExportStatusAsync(
            int exportDetailId)
        {
            return await _httpClient.GetFromJsonAsync<ExportStatusDto>(
                $"/api/Inventory/export-status/{exportDetailId}");
        }

        // Hoàn tác xuất kho
        public async Task<HttpResponseMessage> RollbackExportAsync(
            int exportDetailId)
        {
            return await _httpClient.PostAsync(
                $"/api/Inventory/export/{exportDetailId}/rollback",
                null);
        }
    }

    public class InventoryLotInfoDto
    {
        public int LotId { get; set; }
        public int ProductId { get; set; }
        public int ImportReceiptId { get; set; }
        public int ImportDetailId { get; set; }
        public int Quantity { get; set; }
        public int RemainingQuantity { get; set; }
        public decimal UnitCost { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class ExportStatusDto
    {
        public int ExportDetailId { get; set; }
        public bool IsExported { get; set; }
        public bool IsReversed { get; set; }
    }
}
