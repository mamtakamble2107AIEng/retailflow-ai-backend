# RetailFlow AI Backend

A RESTful e-commerce backend API built with Python and FastAPI. It provides product management, user authentication, role-based access control, order processing, and inventory management.

## Features

- **Product Management:** Create, read, update, and delete products.
- **User Authentication:** User registration, login, and JWT-based authentication.
- **Role-Based Access Control:** Separate permissions for administrators and customers.
- **Order Management:** Create orders and view customer order history.
- **Inventory Management:** Automatic stock deduction when orders are placed.
- **Order Cancellation:** Restore inventory when eligible orders are cancelled.
- **Admin Controls:** View all orders and update order statuses.
- **API Documentation:** Interactive Swagger documentation.

## Technology Stack

- Python
- FastAPI
- MySQL
- SQLAlchemy
- PyMySQL
- Pydantic
- JWT
- Argon2 password hashing
- Uvicorn

## Project Structure

```text
retailflow-backend/
├── app/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── dependencies.py
│   ├── security.py
│   └── auth.py
├── tests/
├── venv/
├── .env
├── .gitignore
├── requirements.txt
└── README.md
```

## Installation

1. Clone the repository.
2. Create and activate a Python virtual environment.
3. Install dependencies:

```bash
pip install -r requirements.txt
```

4. Configure your MySQL database and environment variables in `.env`.
5. Start the application:

```bash
python -m uvicorn app.main:app --reload
```

#python -m pytest tests/test_main.py -v

## API Documentation

After starting the application, open:

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

## Security Notes

- Store database credentials and JWT secrets in environment variables.
- Never commit `.env` or authentication tokens to GitHub.
- Public user registration creates customer accounts; administrative access is restricted.

## Project Status

Core product management, authentication, authorization, order processing, and inventory workflows have been implemented.

# RetailFlow AI – E-commerce Management Platform

A full-stack e-commerce project with a **FastAPI backend**, **React admin dashboard**, **MySQL database**, and AI-assisted shopping and inventory features.

RetailFlow AI demonstrates backend engineering, REST API development, authentication, database integration, order and inventory workflows, and frontend integration.

## Key Features

### Backend and security

- User registration and login with JWT authentication.
- Password hashing with Argon2.
- Role-based access for customers and administrators.
- MySQL database integration using SQLAlchemy.
- Pydantic request and response validation.

### Product management

- Create, view, update, and delete products.
- Product search and paginated product listing in the dashboard.
- Product information includes SKU, price, description, and stock quantity.

### Order and customer management

- Create orders and view customer order history.
- Admin view of all orders.
- Update order status.
- Cancel eligible orders and restore product inventory.
- Admin customer listing and customer order-history view.

### Inventory intelligence

- Inventory intelligence dashboard.
- Forecasted demand and inventory summaries.
- Low-stock and inventory alerts.

### AI shopping assistant

- Answers common shopping questions, including delivery and return-policy questions.
- Recommends available products using product data.
- Supports product comparisons, including price and stock information.

### React admin dashboard

- Dashboard interface built with React and Tailwind CSS.
- Product, order, and customer management screens.
- Search, pagination, detail views, and status actions.
- AI Shopping Assistant interface with product recommendation and comparison cards.
- Charts using Recharts and icons using Lucide React.

## Technology Stack

| Area              | Technologies                      |
| ----------------- | --------------------------------- |
| Backend           | Python, FastAPI, Uvicorn          |
| Database          | MySQL, SQLAlchemy, PyMySQL        |
| Validation        | Pydantic                          |
| Authentication    | JWT, Argon2                       |
| AI integration    | LangChain integration with Ollama |
| Frontend          | React, Vite, JavaScript           |
| Styling           | Tailwind CSS                      |
| Charts and icons  | Recharts, Lucide React            |
| API communication | Axios                             |
| Testing           | Pytest                            |
| Containerization  | Docker, Docker Compose            |

## Project Structure

```text
retailflow-ai-backend/
├── app/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── dependencies.py
│   ├── security.py
│   ├── auth.py
│   └── shopping_assistant.py
├── frontend/
│   ├── src/
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
├── tests/
├── .env.example
├── .gitignore
├── Dockerfile
├── compose.yaml
├── requirements.txt
└── README.md
```

> The structure above highlights the main application areas. Additional files may exist in the repository.

## Getting Started

### Prerequisites

- Python 3.12 or a compatible supported Python version
- Node.js and npm
- MySQL
- Git
- Ollama with the configured model available, if using the local LLM-powered shopping assistant

### 1. Clone the repository

```bash
git clone https://github.com/mamtakamble2107AIEng/retailflow-ai-backend.git
cd retailflow-ai-backend
```

### 2. Set up the backend

Create and activate a virtual environment.

**Windows PowerShell**

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
python -m venv venv
source venv/bin/activate
```

Install backend dependencies:

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Create a local `.env` file using `.env.example` as a reference. Configure the database connection and application secrets using the variable names expected by the backend configuration.

- Create the MySQL database before starting the application.
- Use a strong, private JWT signing secret.
- Never commit `.env`, passwords, API keys, or tokens.

### 4. Start the backend

From the project root:

```bash
uvicorn app.main:app --reload
```

Backend base URL:

```text
http://127.0.0.1:8000
```

Interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

### 5. Set up and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite will display the local frontend URL, normally:

```text
http://localhost:5173
```

The frontend API service is configured to call the local FastAPI backend. If you change the backend host or port, update `frontend/src/services/api.js` accordingly.

### 6. Run backend tests

From the project root with the virtual environment activated:

```bash
pytest -v
```

## Main API Areas

The API is documented interactively in Swagger at `/docs`.

| Area            | Example endpoints                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication  | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`                                                                                                      |
| Products        | `GET /products`, `POST /products`, `GET /products/{product_id}`, `PUT /products/{product_id}`, `PATCH /products/{product_id}`, `DELETE /products/{product_id}` |
| Orders          | `POST /orders`, `GET /orders/my-orders`                                                                                                                        |
| Admin orders    | `GET /admin/orders`, `PATCH /admin/orders/{order_id}/status`, `POST /admin/orders/{order_id}/cancel`                                                           |
| Admin customers | `GET /admin/users`                                                                                                                                             |
| Inventory       | `GET /inventory/intelligence-dashboard`                                                                                                                        |
| AI assistant    | `POST /ai/shopping-assistant`, `POST /ai/product-assistant`, `POST /ai/product-comparison`                                                                     |

Most protected endpoints require a valid bearer access token. Check Swagger for each endpoint's request schema and authorization requirements.

## Security

- Keep `.env` out of version control.
- Do not publish JWT tokens, database credentials, or private keys.
- Use a unique strong secret for JWT signing.
- Configure production CORS origins explicitly; do not use unrestricted origins with credentials.
- Use HTTPS and production-grade secret management when deploying.

## Current Scope

This project currently focuses on product, order, customer, inventory, and AI shopping workflows. A persistent shopping cart and online payment integration are not included in the current feature set.

## Future Enhancements

- Persistent shopping cart and checkout.
- Payment gateway integration.
- Automated deployment pipeline.
- Production deployment and monitoring.
- More comprehensive frontend and API integration tests.

## Author

**Amol Kamble**

GitHub: [mamtakamble2107AIEng](https://github.com/mamtakamble2107AIEng)

---

If you find this project useful, feel free to explore the code and share feedback.
