from app.database import SessionLocal
from app.inventory_forecasting import (
    get_daily_sales,
    forecast_product_demand
)
from app.inventory_forecasting import get_inventory_alerts, get_low_stock_alerts


db = SessionLocal()

try:
    daily_sales = get_daily_sales(db)

    print("\nDAILY SALES ANALYSIS")
    alerts = get_inventory_alerts(db)
    for alert in alerts:
        print(alert)
    print(daily_sales)
    print("\nLOW STOCK ALERTS")

    low_stock = get_low_stock_alerts(
        db,
        minimum_stock=10
    )

    for alert in low_stock:
        print(alert)

    if not daily_sales.empty:
        product_id = int(daily_sales.iloc[0]["product_id"])

        forecast = forecast_product_demand(
            daily_sales,
            product_id,
            forecast_days=7
        )

        print("\n7-DAY DEMAND FORECAST")
        print(forecast)

finally:
    db.close()