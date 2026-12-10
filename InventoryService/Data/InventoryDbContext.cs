using Microsoft.EntityFrameworkCore;
using InventoryService.Models;

namespace InventoryService.Data
{
    public class InventoryDbContext : DbContext
    {
        public InventoryDbContext(DbContextOptions<InventoryDbContext> options)
            : base(options)
        {
        }

        public DbSet<InventoryBalance> InventoryBalances { get; set; }

        public DbSet<StockTransaction> StockTransactions { get; set; }

        public DbSet<InventoryLot> InventoryLots { get; set; }

        public DbSet<InventoryLotAllocation> InventoryLotAllocations { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // InventoryBalance
            modelBuilder.Entity<InventoryBalance>()
                .HasKey(i => i.ProductId);

            // StockTransaction
            modelBuilder.Entity<StockTransaction>()
                .HasKey(s => s.TransactionId);

            // InventoryLot
            modelBuilder.Entity<InventoryLot>()
                .HasKey(l => l.LotId);

            // InventoryLotAllocation
            modelBuilder.Entity<InventoryLotAllocation>()
                .HasKey(a => a.AllocationId);

            // Relationship: InventoryLotAllocation -> InventoryLot
            modelBuilder.Entity<InventoryLotAllocation>()
                .HasOne(a => a.InventoryLot)
                .WithMany()
                .HasForeignKey(a => a.LotId);
        }
    }
}
