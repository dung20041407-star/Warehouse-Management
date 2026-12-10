namespace WarehouseTransactionService.DTOs
{
    public class CreateImportDetailDto
    {
        public int ProductId { get; set; }
        public int Quantity { get; set; }
        public decimal UnitCost { get; set; }
    }
}
