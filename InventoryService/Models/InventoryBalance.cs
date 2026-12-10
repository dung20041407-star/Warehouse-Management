namespace InventoryService.Models
{
    public class InventoryBalance
    {
        public int ProductId { get; set; }

        public int Quantity { get; set; }

        public DateTime UpdatedAt { get; set; }
    }
}
