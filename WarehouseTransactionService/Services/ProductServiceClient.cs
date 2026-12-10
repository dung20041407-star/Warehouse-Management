using System.Net.Http.Json;

namespace WarehouseTransactionService.Services
{
    public class ProductServiceClient
    {
        private readonly HttpClient _httpClient;

        public ProductServiceClient(HttpClient httpClient)
        {
            _httpClient = httpClient;
        }

        public async Task<ProductInfoDto?> GetProductAsync(int productId)
        {
            return await _httpClient.GetFromJsonAsync<ProductInfoDto>(
                $"/api/Products/{productId}");
        }
    }

    public class ProductInfoDto
    {
        public int ProductId { get; set; }
        public string ProductCode { get; set; } = string.Empty;
        public string ProductName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
    }
}
