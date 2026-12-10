namespace WarehouseTransactionService.Models
{
    public class ImportReceipt
    {
        public int ImportReceiptId { get; set; }
        public string ReceiptCode { get; set; } = string.Empty;
        public int SupplierId { get; set; }
        public string Status { get; set; } = "Pending";
        public DateTime CreatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }

        public string? FailureReason { get; set; }

        public List<ImportDetail> ImportDetails { get; set; } = new();
    }
}
