namespace WarehouseTransactionService.DTOs
{
    public class CreateImportReceiptDto
    {
        public int SupplierId { get; set; }

        public List<CreateImportDetailDto> Details { get; set; } = new();
    }
}
