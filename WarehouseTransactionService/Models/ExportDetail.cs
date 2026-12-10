namespace WarehouseTransactionService.Models
{
    public class ExportDetail
    {
        public int ExportDetailId { get; set; }
        public int ExportReceiptId { get; set; }
        public int ProductId { get; set; }
        public int Quantity { get; set; }

        public string Status { get; set; } = "Failed";

        public ExportReceipt? ExportReceipt { get; set; }

        public ICollection<ExportDetailAllocation> Allocations { get; set; }
            = new List<ExportDetailAllocation>();
    }
}
