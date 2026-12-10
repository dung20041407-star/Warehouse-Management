using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductService.Data;
using ProductService.Models;
using ProductService.DTOs;
using Microsoft.AspNetCore.Authorization;

namespace ProductService.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ProductsController : ControllerBase
    {
        private readonly ProductDbContext _context;

        public ProductsController(ProductDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetProducts()
        {
            var products = await _context.Products.ToListAsync();

            return Ok(products);
        }
        [HttpGet("{id}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetProductById(int id)
        {
            var product = await _context.Products.FindAsync(id);

            if (product == null)
            {
                return NotFound("Product not found.");
            }

            return Ok(product);
        }
        [HttpPost]
        [ProducesResponseType(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateProduct(CreateProductDto dto)
        {
            // Check duplicate ProductCode
            var exists = await _context.Products
                .AnyAsync(p => p.ProductCode == dto.ProductCode);

            if (exists)
            {
                return Conflict("ProductCode already exists.");
            }

            // Convert DTO to Product
            var product = new Product
            {
                ProductCode = dto.ProductCode,
                ProductName = dto.ProductName,
                Description = dto.Description,
                Unit = dto.Unit,
                Category = dto.Category,
                Brand = dto.Brand,
                Status = "Active",
                CreatedAt = DateTime.Now,
                UpdatedAt = null
            };

            _context.Products.Add(product);

            await _context.SaveChangesAsync();

            return StatusCode(201, product);
        }
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateProduct(int id, UpdateProductDto dto)
        {
            // Find product
            var product = await _context.Products.FindAsync(id);

            if (product == null)
            {
                return NotFound("Product not found.");
            }

            // Check duplicate ProductCode
            var exists = await _context.Products
                .AnyAsync(p => p.ProductCode == dto.ProductCode
                            && p.ProductId != id);

            if (exists)
            {
                return Conflict("ProductCode already exists.");
            }

            // Update product information
            product.ProductCode = dto.ProductCode;
            product.ProductName = dto.ProductName;
            product.Description = dto.Description;
            product.Unit = dto.Unit;
            product.Category = dto.Category;
            product.Brand = dto.Brand;
            product.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            return Ok(product);
        }
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateProductStatus(int id, UpdateProductStatusDto dto)
        {
            // Find product
            var product = await _context.Products.FindAsync(id);

            if (product == null)
            {
                return NotFound("Product not found.");
            }

            // Validate status
            if (dto.Status != "Active" && dto.Status != "Inactive")
            {
                return BadRequest("Status must be Active or Inactive.");
            }

            // Update status
            product.Status = dto.Status;
            product.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            return Ok(product);
        }
    }
}
