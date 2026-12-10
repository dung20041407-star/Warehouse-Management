using Microsoft.EntityFrameworkCore;
using WarehouseTransactionService.Models;

namespace WarehouseTransactionService.Data
{
    public class WarehouseTransactionDbContext : DbContext
    {
        public WarehouseTransactionDbContext(
            DbContextOptions<WarehouseTransactionDbContext> options) : base(options) { }

        public DbSet<ImportReceipt> ImportReceipts { get; set; }
        public DbSet<ImportDetail> ImportDetails { get; set; }
        public DbSet<ExportReceipt> ExportReceipts { get; set; }
        public DbSet<ExportDetail> ExportDetails { get; set; }
        public DbSet<ExportDetailAllocation> ExportDetailAllocations { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // ImportReceipt - ImportDetail
            modelBuilder.Entity<ImportReceipt>()
                .HasKey(i => i.ImportReceiptId);

            modelBuilder.Entity<ImportDetail>()
                .HasKey(i => i.ImportDetailId);

            modelBuilder.Entity<ImportReceipt>()
                .HasMany(i => i.ImportDetails)
                .WithOne(d => d.ImportReceipt)
                .HasForeignKey(d => d.ImportReceiptId);

            // ExportReceipt - ExportDetail
            modelBuilder.Entity<ExportReceipt>()
                .HasKey(e => e.ExportReceiptId);

            modelBuilder.Entity<ExportDetail>()
                .HasKey(e => e.ExportDetailId);

            modelBuilder.Entity<ExportReceipt>()
                .HasMany(e => e.ExportDetails)
                .WithOne(d => d.ExportReceipt)
                .HasForeignKey(d => d.ExportReceiptId);

            // ExportDetail - ExportDetailAllocation
            modelBuilder.Entity<ExportDetailAllocation>()
                .HasKey(a => a.ExportDetailAllocationId);

            modelBuilder.Entity<ExportDetail>()
                .HasMany(d => d.Allocations)
                .WithOne(a => a.ExportDetail)
                .HasForeignKey(a => a.ExportDetailId)
                .OnDelete(DeleteBehavior.Cascade);

            // Unique receipt codes
            modelBuilder.Entity<ImportReceipt>()
                .HasIndex(i => i.ReceiptCode)
                .IsUnique();

            modelBuilder.Entity<ExportReceipt>()
                .HasIndex(e => e.ReceiptCode)
                .IsUnique();

            // Decimal precision
            modelBuilder.Entity<ImportDetail>()
                .Property(i => i.UnitCost)
                .HasPrecision(18, 2);
        }
    }
}
