namespace WarehouseTransactionService.DTOs
{
    public class CreateExportDetailDto
    {
        public int ProductId { get; set; }
        public int Quantity { get; set; }

        public List<LotAllocationDto> Allocations { get; set; } = new();
    }
}
