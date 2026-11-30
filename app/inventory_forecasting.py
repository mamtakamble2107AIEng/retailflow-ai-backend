
import pandas as pd

from sqlalchemy.orm import Session

from app.models import Order, OrderItem, Product


def get_sales_history(db: Session) -> pd.DataFrame:
    """
    Retrieve historical product sales from the database.
    Exclude pending and cancelled orders.
    """

    sales = (
        db.query(
            OrderItem.product_id,
            OrderItem.quantity,
            Order.created_at
        )
        .join(Order, OrderItem.order_id == Order.id)
        .filter(
            Order.status.in_([
                "confirmed",
                "shipped",
                "delivered"
            ])
        )
        .all()
    )

    sales_data = [
        {
            "product_id": sale.product_id,
            "quantity": sale.quantity,
            "date": sale.created_at
        }
        for sale in sales
    ]

    return pd.DataFrame(
        sales_data,
        columns=["product_id", "quantity", "date"]
    )

def test_sales_history(db: Session):
    sales_df = get_sales_history(db)

    print("\nSALES HISTORY")
    print(sales_df)

    print("\nTOTAL SALES RECORDS:", len(sales_df))

    return sales_df
  

def get_daily_sales(db: Session) -> pd.DataFrame:
    """Calculate daily units sold, including days with zero sales."""

    sales_df = get_sales_history(db)

    if sales_df.empty:
        return pd.DataFrame(
            columns=["product_id", "date", "quantity"]
        )

    sales_df["date"] = pd.to_datetime(
        sales_df["date"]
    ).dt.normalize()

    daily_sales = (
        sales_df
        .groupby(["product_id", "date"])["quantity"]
        .sum()
        .reset_index()
    )

    complete_sales = []

    for product_id, product_data in daily_sales.groupby(
        "product_id"
    ):
        product_data = product_data.set_index("date")

        all_dates = pd.date_range(
           start=product_data.index.min(),
           end=pd.Timestamp.now().normalize(),
           freq="D"
)

        product_data = product_data.reindex(
            all_dates,
            fill_value=0
        )

        product_data["product_id"] = product_id
        product_data.index.name = "date"

        complete_sales.append(
            product_data.reset_index()
        )

    return pd.concat(
        complete_sales,
        ignore_index=True
    )[["product_id", "date", "quantity"]]


def forecast_product_demand(
    daily_sales: pd.DataFrame,
    product_id: int,
    forecast_days: int = 7
) -> dict:
    """Forecast demand using the latest 7 calendar days."""

    product_sales = daily_sales[
        daily_sales["product_id"] == product_id
    ].copy()

    if product_sales.empty:
        return {
            "product_id": product_id,
            "forecast_days": forecast_days,
            "forecast_daily_demand": 0,
            "forecast_total_demand": 0,
            "message": "No sales history available."
        }

    product_sales["date"] = pd.to_datetime(
        product_sales["date"]
    )

    product_sales = product_sales.sort_values("date")

    last_date = product_sales["date"].max()

    recent_sales = product_sales[
        product_sales["date"] > last_date - pd.Timedelta(days=7)
    ]

    average_daily_sales = recent_sales["quantity"].mean()

    forecast_daily_demand = round(
        float(average_daily_sales), 2
    )

    forecast_total_demand = round(
        forecast_daily_demand * forecast_days
    )

    return {
        "product_id": product_id,
        "forecast_days": forecast_days,
        "forecast_daily_demand": forecast_daily_demand,
        "forecast_total_demand": forecast_total_demand,
        "forecast_method": "rolling_7_day_average",
        "historical_records_used": len(recent_sales)
    }
    

def get_inventory_alerts(db: Session) -> list:
    """
    Compare current product stock with forecasted 7-day demand.
    """

    products = db.query(Product).all()
    daily_sales = get_daily_sales(db)

    alerts = []

    for product in products:

        product_sales = daily_sales[
            daily_sales["product_id"] == product.id
        ]

        if product_sales.empty:
            alerts.append({
                "product_id": product.id,
                "product_name": product.name,
                "current_stock": product.stock_quantity,
                "status": "insufficient_sales_history",
                "message": "Not enough sales data to forecast."
            })
            continue

        forecast = forecast_product_demand(
            daily_sales,
            product.id,
            forecast_days=7
        )

        expected_demand = forecast["forecast_total_demand"]

        if product.stock_quantity < expected_demand:
            status = "reorder_required"
            message = "Current stock may not cover 7-day demand."

        else:
            status = "stock_sufficient"
            message = "Current stock covers forecasted demand."

        alerts.append({
            "product_id": product.id,
            "product_name": product.name,
            "current_stock": product.stock_quantity,
            "forecasted_demand": expected_demand,
            "status": status,
            "message": message
        })

    return alerts


def get_low_stock_alerts(db: Session, minimum_stock: int = 10) -> list:
    """
    Identify products whose current stock is below
    the configured minimum stock level.
    """

    products = db.query(Product).all()

    alerts = []

    for product in products:
        if product.stock_quantity < minimum_stock:
            alerts.append({
                "product_id": product.id,
                "product_name": product.name,
                "current_stock": product.stock_quantity,
                "minimum_stock": minimum_stock,
                "status": "low_stock",
                "message": "Stock is below the minimum threshold."
            })

    return alerts



import math


def evaluate_forecast(
    actual_values: list,
    predicted_values: list
) -> dict:
    """Evaluate forecast accuracy using MAE and RMSE."""

    if len(actual_values) != len(predicted_values):
        raise ValueError(
            "Actual and predicted values must have equal lengths."
        )

    if not actual_values:
        raise ValueError(
            "At least one observation is required."
        )

    errors = [
        actual - predicted
        for actual, predicted in zip(
            actual_values,
            predicted_values
        )
    ]

    mae = sum(abs(error) for error in errors) / len(errors)

    rmse = math.sqrt(
        sum(error ** 2 for error in errors) / len(errors)
    )

    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "observations": len(errors)
    }


def backtest_product_forecast(
    daily_sales: pd.DataFrame,
    product_id: int,
    min_training_days: int = 7
) -> dict:
    """Evaluate rolling-average forecasts using chronological backtesting."""

    product_sales = daily_sales[
        daily_sales["product_id"] == product_id
    ].copy()

    if product_sales.empty:
        return {
            "product_id": product_id,
            "message": "No sales history available."
        }

    product_sales["date"] = pd.to_datetime(
        product_sales["date"]
    )

    product_sales = product_sales.sort_values("date").reset_index(
        drop=True
    )

    if len(product_sales) <= min_training_days:
        return {
            "product_id": product_id,
            "message": "Insufficient history for backtesting.",
            "historical_records": len(product_sales),
            "minimum_required": min_training_days + 1
        }

    actual_values = []
    predicted_values = []

    for test_index in range(
        min_training_days,
        len(product_sales)
    ):
        training_data = product_sales.iloc[:test_index].copy()

        actual = float(
            product_sales.iloc[test_index]["quantity"]
        )

        prediction = forecast_product_demand(
            training_data,
            product_id,
            forecast_days=1
        )

        predicted = prediction["forecast_daily_demand"]

        actual_values.append(actual)
        predicted_values.append(predicted)

    metrics = evaluate_forecast(
        actual_values,
        predicted_values
    )

    return {
        "product_id": product_id,
        "forecast_method": "rolling_7_day_average",
        "backtesting_method": "chronological",
        "historical_records": len(product_sales),
        "evaluation": metrics
    }
