# Odoo Integration Server

Complete backend server for integrating React frontend, N8N workflows, and WhatsApp with Odoo 17.

## 📋 Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────┐
│   React     │─────▶│ Your Server  │─────▶│  Odoo   │
│  Frontend   │      │  (Node.js)   │      │   17    │
└─────────────┘      └──────────────┘      └─────────┘
                            ▲
                            │
                     ┌──────┴──────┐
                     │     N8N     │
                     │  (WhatsApp) │
                     └─────────────┘
```

**Why this architecture?**
- ✅ Secure (Odoo credentials stay server-side)
- ✅ Add business logic/validation
- ✅ Unified API for both WhatsApp and Web
- ✅ Can cache, transform, aggregate data

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Create a `.env` file in the project root:

```env
# Server Configuration
PORT=5000

# Odoo Configuration
ODOO_URL=http://localhost:8069
ODOO_DB=your_database_name
ODOO_USERNAME=admin
ODOO_PASSWORD=admin
```

### 3. Start the Server

```bash
# Development mode (auto-restart on changes)
npm run dev

# Production mode
npm start
```

### 4. Test the Connection

```bash
# Health check
curl http://localhost:5000/health

# Server info
curl http://localhost:5000/api/info
```

## 📡 API Endpoints

### Authentication

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin",
  "database": "your_database" (optional)
}

Response:
{
  "success": true,
  "token": "abc123...",
  "user": { "id": 2, "name": "Admin", ... }
}
```

#### Logout
```http
POST /api/auth/logout
Authorization: Bearer <token>
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer <token>
```

### Products

#### List Products
```http
GET /api/products?search=laptop&limit=100
Authorization: Bearer <token>
```

#### Create Product
```http
POST /api/products
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "New Product",
  "list_price": 100.00,
  "standard_price": 50.00,
  "type": "product",
  "uom_id": 1,
  "default_code": "PROD001"
}
```

#### Update Product
```http
PUT /api/products/123
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Product",
  "list_price": 150.00
}
```

#### Delete Product
```http
DELETE /api/products/123
Authorization: Bearer <token>
```

### Stock Operations

#### Create Stock Transfer
```http
POST /api/stock/transfer
Authorization: Bearer <token>
Content-Type: application/json

{
  "product_id": 123,
  "quantity": 10,
  "source_location_id": 8,
  "dest_location_id": 12,
  "lot_id": null (optional)
}
```

#### Get Stock Quantities
```http
GET /api/stock/quantities?product_id=123&location_id=8
Authorization: Bearer <token>
```

### Sales Orders

#### List Customers
```http
GET /api/customers
Authorization: Bearer <token>
```

#### Create Sales Order
```http
POST /api/sales-orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "partner_id": 7,
  "order_lines": [
    {
      "product_id": 123,
      "quantity": 5,
      "price_unit": 100.00,
      "name": "Product Name"
    }
  ]
}
```

#### List Sales Orders
```http
GET /api/sales-orders?limit=50
Authorization: Bearer <token>
```

### Generic Query Endpoint

This is your **original flexible endpoint** for any Odoo model:

```http
GET /api/odoo/query?model=product.product&domain=[["type","=","product"]]&fields=["id","name","list_price"]&compute=SUM(list_price)
```

**Parameters:**
- `model` (required): Odoo model name (e.g., `product.product`, `sale.order`)
- `method` (optional): Odoo method, defaults to `search_read`
- `domain` (optional): Filter criteria as JSON array or comma-separated
- `fields` (optional): Fields to return as JSON array or comma-separated
- `compute` (optional): Compute expression like `SUM(field)`, `AVG(field)`, `COUNT()`

**Examples:**

```bash
# Get all products
curl "http://localhost:5000/api/odoo/query?model=product.product&fields=id,name,list_price"

# Get products with stock > 0
curl "http://localhost:5000/api/odoo/query?model=stock.quant&domain=[[\"quantity\",\">\",0]]&fields=product_id,quantity"

# Get total sales amount
curl "http://localhost:5000/api/odoo/query?model=sale.order&fields=amount_total&compute=SUM(amount_total)"
```

## 🔗 Frontend Integration

### 1. Install Frontend API Client

Copy the `api.js` file to your React project:

```
frontend/
  src/
    services/
      api.js      ← Place here
```

### 2. Configure Frontend

Create `.env` in your React project:

```env
REACT_APP_API_URL=http://localhost:5000/api
```

### 3. Use in Components

```javascript
import { api } from './services/api';

// Login
const user = await api.login('admin', 'admin');

// Fetch products
const products = await api.fetchProducts();

// Create sales order
const result = await api.createSalesOrder({
  partner_id: 7,
  order_lines: [
    { product_id: 123, quantity: 5, price_unit: 100 }
  ]
});
```

## 🤖 N8N WhatsApp Integration

### Webhook URL
```
POST http://localhost:5000/api/webhooks/n8n/whatsapp
```

### Request Body
```json
{
  "message": "Check stock for Product A",
  "sender": "John Doe",
  "phone": "+1234567890"
}
```

### Response
```json
{
  "success": true,
  "response": "📦 Stock levels:\n• Product A: 50 units",
  "sender": "John Doe"
}
```

### N8N Workflow Example

1. **Trigger**: WhatsApp message received
2. **HTTP Request**: POST to `/api/webhooks/n8n/whatsapp`
3. **WhatsApp Response**: Send `response` back to user

## 📊 Available Models

Common Odoo models you can query:

- `product.product` - Products
- `product.template` - Product templates
- `stock.location` - Warehouse locations
- `stock.quant` - Stock quantities
- `stock.picking` - Stock transfers
- `stock.move` - Stock movements
- `sale.order` - Sales orders
- `sale.order.line` - Sales order lines
- `purchase.order` - Purchase orders
- `res.partner` - Customers/Vendors
- `stock.lot` - Lot/Serial numbers
- `uom.uom` - Units of measure

## 🔒 Security Best Practices

### Production Deployment

1. **Use environment variables** (never commit `.env`)
2. **Implement JWT** instead of simple tokens
3. **Use Redis** for session storage
4. **Enable HTTPS** with SSL certificates
5. **Rate limiting** to prevent abuse
6. **Encrypt passwords** in session storage

### Example Production Config

```javascript
// Install: npm install jsonwebtoken redis
import jwt from 'jsonwebtoken';
import redis from 'redis';

const JWT_SECRET = process.env.JWT_SECRET;
const redisClient = redis.createClient({
  url: process.env.REDIS_URL
});
```

## 🐛 Troubleshooting

### Connection Refused
```
Error: connect ECONNREFUSED 127.0.0.1:8069
```
**Solution**: Check that Odoo is running and accessible at the configured URL.

### Authentication Failed
```
Error: Invalid credentials
```
**Solution**: Verify `ODOO_USERNAME` and `ODOO_PASSWORD` in `.env` file.

### CORS Errors
```
Access to fetch blocked by CORS policy
```
**Solution**: Server already has CORS enabled. Ensure frontend URL is correct.

### Port Already in Use
```
Error: listen EADDRINUSE: address already in use :::5000
```
**Solution**: Change `PORT` in `.env` or kill the process using port 5000.

## 📁 Project Structure

```
project-root/
├── server.js           # Main server file
├── package.json        # Dependencies
├── .env               # Configuration (DO NOT COMMIT)
├── .env.example       # Example configuration
└── README.md          # This file

frontend/
├── src/
│   ├── services/
│   │   └── api.js     # Frontend API client
│   ├── components/
│   └── pages/
└── .env               # Frontend config
```

## 🚢 Deployment

### Docker Deployment

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 5000

CMD ["node", "server.js"]
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  backend:
    build: .
    ports:
      - "5000:5000"
    environment:
      - ODOO_URL=http://odoo:8069
      - ODOO_DB=your_database
      - ODOO_USERNAME=admin
      - ODOO_PASSWORD=admin
    depends_on:
      - odoo

  odoo:
    image: odoo:17
    ports:
      - "8069:8069"
    environment:
      - HOST=db
      - USER=odoo
      - PASSWORD=odoo
    depends_on:
      - db

  db:
    image: postgres:15
    environment:
      - POSTGRES_DB=postgres
      - POSTGRES_USER=odoo
      - POSTGRES_PASSWORD=odoo
```

Run with:
```bash
docker-compose up -d
```

## 📝 License

MIT

## 🤝 Contributing

Contributions welcome! Please open an issue or submit a pull request.

## 📞 Support

For issues and questions:
1. Check the troubleshooting section
2. Review Odoo documentation: https://www.odoo.com/documentation/17.0/
3. Open a GitHub issue