namespace WarehouseTransactionService.Models
{
    public class ImportDetail
    {
        public int ImportDetailId { get; set; }
        public int ImportReceiptId { get; set; }
        public int ProductId { get; set; }
        public int Quantity { get; set; }
        public decimal UnitCost { get; set; }

        public ImportReceipt? ImportReceipt { get; set; }
    }
}
