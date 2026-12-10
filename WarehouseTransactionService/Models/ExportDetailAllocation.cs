namespace WarehouseTransactionService.Models
{
    public class ExportDetailAllocation
    {
        public int ExportDetailAllocationId { get; set; }

        public int ExportDetailId { get; set; }

        public int LotId { get; set; }

        public int Quantity { get; set; }

        public ExportDetail? ExportDetail { get; set; }
    }
}
