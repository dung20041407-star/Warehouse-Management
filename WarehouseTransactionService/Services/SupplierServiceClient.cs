using System.Net.Http.Json;

namespace WarehouseTransactionService.Services
{
    public class SupplierServiceClient
    {
        private readonly HttpClient _httpClient;

        public SupplierServiceClient(HttpClient httpClient)
        {
            _httpClient = httpClient;
        }

        public async Task<SupplierInfoDto?> GetSupplierAsync(int supplierId)
        {
            return await _httpClient.GetFromJsonAsync<SupplierInfoDto>(
                $"/api/Suppliers/{supplierId}");
        }
    }

    public class SupplierInfoDto
    {
        public int SupplierId { get; set; }
        public string SupplierCode { get; set; } = string.Empty;
        public string SupplierName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
    }
}
