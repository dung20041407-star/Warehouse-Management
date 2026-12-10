namespace InventoryService.DTOs
{
    public class ExportStockDto
    {
        public int ProductId { get; set; }

        public int ExportDetailId { get; set; }

        public List<LotAllocationDto> Allocations { get; set; } = new();
    }
}
