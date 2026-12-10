namespace WarehouseTransactionService.Models
{
    public class ExportReceipt
    {
        public int ExportReceiptId { get; set; }
        public string ReceiptCode { get; set; } = string.Empty;
        public string Recipient { get; set; } = string.Empty;
        public string? Purpose { get; set; }
        public string Status { get; set; } = "Pending";
        public DateTime CreatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }

        public List<ExportDetail> ExportDetails { get; set; } = new();
    }
}
