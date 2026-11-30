
from fastapi import FastAPI, FastAPI, HTTPException, Request, Depends, Query
from sqlalchemy.orm import Session, selectinload
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine
from app.dependencies import get_db
from app.models import Order, OrderItem, Product, User
from app.schemas import ProductComparisonRequest

from app.inventory_forecasting import (
    get_sales_history,
    get_daily_sales,
    forecast_product_demand,
    get_inventory_alerts,
    get_low_stock_alerts,
    backtest_product_forecast
)


from app.schemas import (
    ProductCreate,
    ProductResponse,
    ProductUpdate,
    UserCreate,
    UserResponse,
    UserLogin,
    Token,
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
    ShoppingAssistantRequest,
    ShoppingAssistantResponse,
)

from app.security import hash_password, verify_password
from fastapi.responses import JSONResponse
from app.auth import create_access_token, get_current_user, get_current_admin

from decimal import Decimal
from sqlalchemy import select


from app.recommendations import (
    get_product_recommendations,
    get_personalized_recommendations
)
# Create FastAPI application
app = FastAPI(
    title="RetailFlow AI Backend",
    description="E-commerce management API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)

@app.exception_handler(Exception)
async def global_exception_handler(
    request: Request,
    exc: Exception
):
    logger.exception(
        "Unexpected error on %s %s",
        request.method,
        request.url.path
    )

    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "message": "Internal server error",
            "path": request.url.path
        }
    )


@app.exception_handler(Exception)
async def global_exception_handler(
    request: Request,
    exc: Exception
):
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "message": "Internal server error",
            "path": request.url.path
        }
    )



@app.post(
    "/auth/register",
    response_model=UserResponse,
    status_code=201
)
def register_user(
    user_data: UserCreate,
    db: Session = Depends(get_db)
):
    # Check whether email already exists
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    # Hash the password
    hashed_password = hash_password(user_data.password)

    # Create customer account
    new_user = User(
        full_name=user_data.full_name,
        email=user_data.email,
        hashed_password=hashed_password,
        role="customer",
        is_active=True
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@app.post("/auth/login", response_model=Token)
def login_user(
    user_data: UserLogin,
    db: Session = Depends(get_db)
):
    # Find user by email
    user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    # Check user and password
    if not user or not verify_password(
        user_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    # Check account status
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive"
        )

    # Generate JWT token
    access_token = create_access_token(
        data={
            "sub": str(user.id),
            "role": user.role
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }

@app.get("/auth/me", response_model=UserResponse)
def read_current_user(
    current_user: User = Depends(get_current_user)
):
    return current_user

@app.get("/admin/users", response_model=list[UserResponse])
def get_all_users(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    users = db.query(User).order_by(User.created_at.desc()).all()

    return users

# Home API
@app.get("/")
def home():
    return {
        "message": "Welcome to RetailFlow AI Backend!",
        "status": "Running successfully"
    }

# Health check API
@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }

@app.post("/products", response_model=ProductResponse, status_code=201)
def create_product(
    product: ProductCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    # Check whether SKU already exists
    existing_product = db.query(Product).filter(
        Product.sku == product.sku
    ).first()

    if existing_product:
        raise HTTPException(
            status_code=400,
            detail="Product SKU already exists"
        )

    # Create a new product
    new_product = Product(**product.model_dump())

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


@app.get("/products", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db),
                 current_user: User = Depends(get_current_user)):
    products = db.query(Product).all()
    return products


@app.get("/recommendations/products/{product_id}")
def recommend_products(
    product_id: int,
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Find the selected product
    target_product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not target_product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    # Retrieve available products
    products = db.query(Product).filter(
        Product.stock_quantity > 0
    ).all()

    # Generate recommendations
    recommendations = get_product_recommendations(
        products=products,
        target_product_id=product_id,
        limit=limit
    )

    return {
        "target_product": target_product.name,
        "recommendations": [
            {
                "product_id": item["product"].id,
                "name": item["product"].name,
                "description": item["product"].description,
                "price": item["product"].price,
                "similarity_score": item["similarity_score"]
            }
            for item in recommendations
        ]
    }


@app.get("/recommendations/me")
def recommend_for_current_user(
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Find products purchased through completed or confirmed orders
    purchased_products = (
        db.query(Product)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, Order.id == OrderItem.order_id)
        .filter(
            Order.user_id == current_user.id,
            Order.status.in_(["confirmed", "shipped", "delivered"])
        )
        .distinct()
        .all()
    )

    if not purchased_products:
        return {
            "message": "No purchase history found. Personalized recommendations are not available yet.",
            "recommendations": []
        }

    # Exclude products the customer has already purchased
    purchased_product_ids = [
        product.id for product in purchased_products
    ]

    # Find available products not previously purchased
    available_products = (
        db.query(Product)
        .filter(
            Product.stock_quantity > 0,
            ~Product.id.in_(purchased_product_ids)
        )
        .all()
    )

    # Generate personalized recommendations
    recommendations = get_personalized_recommendations(
        purchased_products=purchased_products,
        available_products=available_products,
        limit=limit
    )

    return {
        "customer_id": current_user.id,
        "purchase_history_count": len(purchased_products),
        "recommendations": [
            {
                "product_id": item["product"].id,
                "name": item["product"].name,
                "description": item["product"].description,
                "price": item["product"].price,
                "similarity_score": item["similarity_score"]
            }
            for item in recommendations
        ]
    }
from app.inventory_forecasting import (
    get_sales_history,
    get_daily_sales,
    forecast_product_demand,
    get_inventory_alerts,
    get_low_stock_alerts
)


@app.get("/inventory/sales-history")
def inventory_sales_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve historical sales data."""

    sales_df = get_sales_history(db)

    if sales_df.empty:
        return {
            "message": "No sales history available.",
            "total_records": 0,
            "sales": []
        }

    sales = sales_df.copy()

    sales["date"] = (
        sales["date"].astype(str)
    )

    return {
        "total_records": len(sales),
        "sales": sales.to_dict(orient="records")
    }


@app.get("/inventory/forecast/{product_id}")
def inventory_demand_forecast(
    product_id: int,
    forecast_days: int = Query(default=7, ge=1, le=90),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Forecast product demand."""

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    daily_sales = get_daily_sales(db)

    forecast = forecast_product_demand(
        daily_sales,
        product_id,
        forecast_days
    )

    return {
        "product_id": product.id,
        "product_name": product.name,
        "current_stock": product.stock_quantity,
        "forecast": forecast
    }


@app.get("/inventory/low-stock-alerts")
def inventory_low_stock_alerts(
    minimum_stock: int = Query(default=10, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve products with low inventory."""

    alerts = get_low_stock_alerts(
        db,
        minimum_stock
    )

    return {
        "minimum_stock": minimum_stock,
        "total_alerts": len(alerts),
        "alerts": alerts
    }
from app.inventory_forecasting import (
    get_sales_history,
    get_daily_sales,
    forecast_product_demand,
    get_low_stock_alerts,
    backtest_product_forecast
)


@app.get("/inventory/forecast-evaluation/{product_id}")
def inventory_forecast_evaluation(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Evaluate demand forecasting using historical sales."""

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    daily_sales = get_daily_sales(db)

    evaluation = backtest_product_forecast(
        daily_sales,
        product_id
    )

    return {
        "product_id": product.id,
        "product_name": product.name,
        "evaluation": evaluation
    }


@app.get("/products/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db),
                current_user: User = Depends(get_current_user)):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return product



@app.put("/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    product_data: ProductCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    # Check whether another product uses this SKU
    duplicate_sku = db.query(Product).filter(
        Product.sku == product_data.sku,
        Product.id != product_id
    ).first()

    if duplicate_sku:
        raise HTTPException(
            status_code=400,
            detail="SKU already belongs to another product"
        )

    for key, value in product_data.model_dump().items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return product


@app.patch("/products/{product_id}", response_model=ProductResponse)
def partial_update_product(
    product_id: int,
    product_data: ProductUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    update_data = product_data.model_dump(exclude_unset=True)

    if "sku" in update_data:
        duplicate_sku = db.query(Product).filter(
            Product.sku == update_data["sku"],
            Product.id != product_id
        ).first()

        if duplicate_sku:
            raise HTTPException(
                status_code=400,
                detail="SKU already belongs to another product"
            )

    for key, value in update_data.items():
        setattr(product, key, value)

    db.commit()
    db.refresh(product)

    return product


@app.delete("/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    db.delete(product)
    db.commit()

    return {
        "message": "Product deleted successfully",
        "product_id": product_id
    }


@app.post(
    "/orders",
    response_model=OrderResponse,
    status_code=201
)
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        # Step 1: Combine quantities for duplicate product IDs
        requested_quantities = {}

        for item in order_data.items:
            requested_quantities[item.product_id] = (
                requested_quantities.get(item.product_id, 0)
                + item.quantity
            )

        # Step 2: Initialize order details
        total_amount = Decimal("0.00")
        order_items = []

        # Step 3: Lock and validate products
        for product_id in sorted(requested_quantities):
            quantity = requested_quantities[product_id]

            product = db.execute(
                select(Product)
                .where(Product.id == product_id)
                .with_for_update()
            ).scalar_one_or_none()

            if product is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product {product_id} not found"
                )

            if product.stock_quantity < quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.name}"
                )

            # Step 4: Calculate order total
            item_price = Decimal(str(product.price))
            total_amount += item_price * quantity

            order_items.append({
                "product": product,
                "quantity": quantity,
                "unit_price": item_price
            })

        # Step 5: Create main order
        new_order = Order(
            user_id=current_user.id,
            total_amount=total_amount,
            status="pending"
        )

        db.add(new_order)
        db.flush()

        # Step 6: Add order items and reduce inventory
        for item in order_items:
            product = item["product"]

            product.stock_quantity -= item["quantity"]

            new_order.items.append(
                OrderItem(
                    product_id=product.id,
                    quantity=item["quantity"],
                    unit_price=item["unit_price"]
                )
            )

        # Step 7: Commit transaction
        db.commit()

        # Step 8: Reload order with its items
        saved_order = db.execute(
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == new_order.id)
        ).scalar_one()

        return saved_order

    except Exception:
        db.rollback()
        raise

@app.get("/orders/my-orders", response_model=list[OrderResponse])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    orders = db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
    ).scalars().all()

    return orders

@app.get("/admin/orders", response_model=list[OrderResponse])
def get_all_orders(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    orders = db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .order_by(Order.created_at.desc())
    ).scalars().all()

    return orders

@app.patch("/admin/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    status_data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    order = db.query(Order).filter(Order.id == order_id).first()

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    order.status = status_data.status

    db.commit()
    db.refresh(order)

    return {
        "message": "Order status updated successfully",
        "order_id": order.id,
        "status": order.status
    }

@app.post("/admin/orders/{order_id}/cancel")
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    try:
        # Lock the order to prevent simultaneous cancellation
        order = db.execute(
            select(Order)
            .where(Order.id == order_id)
            .with_for_update()
        ).scalar_one_or_none()

        if order is None:
            raise HTTPException(
                status_code=404,
                detail="Order not found"
            )

        if order.status == "cancelled":
            raise HTTPException(
                status_code=409,
                detail="Order is already cancelled"
            )

        if order.status not in ["pending", "confirmed"]:
            raise HTTPException(
                status_code=400,
                detail="Only pending or confirmed orders can be cancelled"
            )

        # Restore each product's inventory
        for item in order.items:
            product = db.execute(
                select(Product)
                .where(Product.id == item.product_id)
                .with_for_update()
            ).scalar_one_or_none()

            if product is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product {item.product_id} not found"
                )

            product.stock_quantity += item.quantity

        order.status = "cancelled"

        db.commit()

        return {
            "message": "Order cancelled and inventory restored",
            "order_id": order.id,
            "status": order.status
        }

    except Exception:
        db.rollback()
        raise

from app.shopping_assistant import (
    answer_shopping_question,
    answer_product_question,
    compare_products
)


@app.post(
    "/ai/shopping-assistant",
    response_model=ShoppingAssistantResponse,
    tags=["AI Shopping Assistant"]
)
def shopping_assistant(
    request: ShoppingAssistantRequest,
    current_user: User = Depends(get_current_user)
):
    answer = answer_shopping_question(request.question)

    return ShoppingAssistantResponse(
        answer=answer
    )
@app.post(
    "/ai/product-assistant",
    tags=["AI Shopping Assistant"]
)

    
def product_shopping_assistant(
    request: ShoppingAssistantRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    answer = answer_product_question(
        request.question,
        db
    )

    return {
        "answer": answer
    }

    
@app.post(
    "/ai/product-comparison",
    tags=["AI Shopping Assistant"]
)
def product_comparison(
    request: ProductComparisonRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = compare_products(
        request.product_name_1,
        request.product_name_2,
        db
    )

    return {
        "comparison": result
    }
    
@app.get("/inventory/intelligence-dashboard")
def inventory_intelligence_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Combined inventory intelligence dashboard."""

    products = db.query(Product).all()

    daily_sales = get_daily_sales(db)

    low_stock_alerts = get_low_stock_alerts(db)
    inventory_alerts = get_inventory_alerts(db)

    product_insights = []
    total_forecasted_demand = 0

    for product in products:

        forecast = forecast_product_demand(
            daily_sales,
            product.id,
            forecast_days=7
        )

        backtesting = backtest_product_forecast(
            daily_sales,
            product.id
        )

        total_forecasted_demand += forecast.get(
            "forecast_total_demand", 0
        )

        product_insights.append({
            "product_id": product.id,
            "product_name": product.name,
            "current_stock": product.stock_quantity,
            "forecast": forecast,
            "backtesting": backtesting
        })

    return {
        "forecast_days": 7,
        "total_products": len(products),
        "total_low_stock_alerts": len(low_stock_alerts),
        "total_inventory_alerts": len(inventory_alerts),
        "total_forecasted_demand": total_forecasted_demand,
        "products": product_insights,
        "inventory_alerts": inventory_alerts,
        "low_stock_alerts": low_stock_alerts
    }