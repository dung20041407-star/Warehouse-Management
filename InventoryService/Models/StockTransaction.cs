namespace InventoryService.Models
{
    public class StockTransaction
    {
        public int TransactionId { get; set; }

        public int ProductId { get; set; }

        public string TransactionType { get; set; } = string.Empty;

        public int QuantityChange { get; set; }

        public string ReferenceId { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; }
    }
}
