namespace WarehouseTransactionService.DTOs
{
    public class RetryExportDto
    {
        public List<RetryExportDetailDto> Details { get; set; } = new();
    }

    public class RetryExportDetailDto
    {
        public int ExportDetailId { get; set; }
        public int Quantity { get; set; }

        public List<LotAllocationDto> Allocations { get; set; } = new();
    }
}