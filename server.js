// Import required packages
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { verifyToken } = require('./routes/middleware');
console.log('✅ Middleware loaded:', typeof verifyToken);
// Initialize Express app and Prisma
const app = express();
const prisma = new PrismaClient();
//Importing routes//
const authRoutes = require('./routes/auth');

// Middleware
app.use(cors());  // Allows frontend to connect
app.use(express.json());  // Allows reading JSON data from requests
//using auth routes//
app.use('/api/auth', authRoutes);

// ========== TEST ROUTE ==========
// Just to check if server is working
app.get('/', (req, res) => {
  res.json({ 
    message: 'QuickMart Backend is running! 🚀',
    status: 'success' 
  });
});

// ========== PRODUCT ROUTES ==========

// GET all products
app.get('/api/products', async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { inStock: true },  // Only show products in stock
      orderBy: { createdAt: 'desc' }  // Newest first
    });
    
    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching products',
      error: error.message 
    });
  }
});

// GET single product by ID
app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const product = await prisma.product.findUnique({
      where: { id: parseInt(id) }
    });
    
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }
    
    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching product',
      error: error.message 
    });
  }
});

// CREATE new product (for your admin panel)
app.post('/api/products', verifyToken, async (req, res) => {
  try {
    const { name, description, price, oldPrice, category, image, quantity, unit } = req.body;
    
    const product = await prisma.product.create({
      data: {
        name,
        description,
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : null,
        category,
        image,
        quantity: parseInt(quantity) || 0,
        unit: unit || 'kg',
        inStock: true
      }
    });
    
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error creating product',
      error: error.message 
    });
  }
});

// UPDATE product (for your admin panel)
app.put('/api/products/:id', verifyToken ,async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, oldPrice, category, image, quantity, unit, inStock } = req.body;
    
    const product = await prisma.product.update({
      where: { id: parseInt(id) },
      data: {
        name,
        description,
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : null,
        category,
        image,
        quantity: parseInt(quantity),
        unit,
        inStock
      }
    });
    
    res.json({
      success: true,
      message: 'Product updated successfully',
      data: product
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error updating product',
      error: error.message 
    });
  }
});

// DELETE product (for your admin panel)
app.delete('/api/products/:id', verifyToken ,async (req, res) => {
  try {
    const { id } = req.params;
    
    await prisma.product.delete({
      where: { id: parseInt(id) }
    });
    
    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting product',
      error: error.message 
    });
  }
});

// ========== ORDER ROUTES ==========

// CREATE new order (from customer app)
app.post('/api/orders', async (req, res) => {
  try {
    const { customerName, customerPhone, deliveryAddress, items, totalAmount } = req.body;
    
    // Create order with items
    const order = await prisma.order.create({
      data: {
        customerName,
        customerPhone,
        deliveryAddress,
        totalAmount: parseFloat(totalAmount),
        status: 'pending',
        paymentMethod: 'cash',
        user: {
          connectOrCreate: {
            where: { phone: customerPhone },
            create: {
              name: customerName,
              phone: customerPhone,
              address: deliveryAddress
            }
          }
        },
        orderItems: {
          create: items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price
          }))
        }
      },
      include: {
        orderItems: {
          include: {
            product: true
          }
        }
      }
    });
    
    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error creating order',
      error: error.message 
    });
  }
});

// GET all orders (for your admin panel)
app.get('/api/orders', async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        orderItems: {
          include: {
            product: true
          }
        },
        user: true
      },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching orders',
      error: error.message 
    });
  }
});

// UPDATE order status (for your admin panel)
app.patch('/api/orders/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const order = await prisma.order.update({
      where: { id: parseInt(id) },
      data: { status }
    });
    
    res.json({
      success: true,
      message: 'Order status updated',
      data: order
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: 'Error updating order status',
      error: error.message 
    });
  }
});
// GET orders by customer phone
app.get('/api/orders/customer/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    
    const orders = await prisma.order.findMany({
      where: {
        customerPhone: phone
      },
      include: {
        orderItems: {
          include: {
            product: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching orders',
      error: error.message
    });
  }
});

// ========== START SERVER ==========
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📦 Database connected`);
  console.log(`✅ Ready to receive requests!`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});