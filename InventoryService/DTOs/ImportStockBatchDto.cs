namespace InventoryService.DTOs
{
    public class ImportStockBatchDto
    {
        public List<ImportStockDto> Details { get; set; } = new();
    }
}
