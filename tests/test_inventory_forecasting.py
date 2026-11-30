
import pandas as pd

from app.inventory_forecasting import forecast_product_demand


def test_forecast_with_seven_days_of_sales():
    daily_sales = pd.DataFrame({
        "product_id": [56] * 7,
        "date": pd.date_range(
            start="2026-11-20",
            periods=7,
            freq="D"
        ),
        "quantity": [2, 0, 1, 0, 0, 0, 4]
    })

    result = forecast_product_demand(
        daily_sales,
        product_id=56,
        forecast_days=7
    )

    assert result["forecast_daily_demand"] == 1.0
    assert result["forecast_total_demand"] == 7
    assert result["forecast_method"] == "rolling_7_day_average"
    assert result["historical_records_used"] == 7


def test_forecast_without_sales_history():
    daily_sales = pd.DataFrame(
        columns=["product_id", "date", "quantity"]
    )

    result = forecast_product_demand(
        daily_sales,
        product_id=100,
        forecast_days=7
    )

    assert result["forecast_total_demand"] == 0
    assert result["forecast_daily_demand"] == 0
    assert result["message"] == "No sales history available."


def test_forecast_uses_only_latest_seven_days():
    dates = pd.date_range(
        start="2026-11-19",
        periods=8,
        freq="D"
    )

    daily_sales = pd.DataFrame({
        "product_id": [56] * 8,
        "date": dates,
        "quantity": [100, 2, 0, 1, 0, 0, 0, 4]
    })

    result = forecast_product_demand(
        daily_sales,
        product_id=56,
        forecast_days=7
    )

    assert result["historical_records_used"] == 7
    assert result["forecast_daily_demand"] == 1.0
    assert result["forecast_total_demand"] == 7



def test_forecast_ignores_other_products():
    daily_sales = pd.DataFrame({
        "product_id": [56, 56, 57, 57],
        "date": pd.to_datetime([
            "2026-11-25",
            "2026-11-26",
            "2026-11-25",
            "2026-11-26"
        ]),
        "quantity": [2, 4, 100, 100]
    })

    result = forecast_product_demand(
        daily_sales,
        product_id=56,
        forecast_days=7
    )

    assert result["forecast_daily_demand"] == 3.0
    assert result["forecast_total_demand"] == 21
    assert result["historical_records_used"] == 2

from app.inventory_forecasting import evaluate_forecast

def test_evaluate_forecast_metrics():
    result = evaluate_forecast(
        actual_values=[10, 20, 30],
        predicted_values=[12, 18, 33]
    )

    assert result["mae"] == 2.33
    assert result["rmse"] == 2.38
    assert result["observations"] == 3


def test_evaluate_forecast_perfect_predictions():
    result = evaluate_forecast(
        actual_values=[10, 20, 30],
        predicted_values=[10, 20, 30]
    )

    assert result["mae"] == 0
    assert result["rmse"] == 0


def test_evaluate_forecast_rejects_unequal_lengths():
    import pytest

    with pytest.raises(ValueError):
        evaluate_forecast(
            actual_values=[10, 20],
            predicted_values=[10]
        )


def test_evaluate_forecast_rejects_empty_values():
    import pytest

    with pytest.raises(ValueError):
        evaluate_forecast(
            actual_values=[],
            predicted_values=[]
        )



from app.inventory_forecasting import backtest_product_forecast


def test_backtest_with_sufficient_sales_history():
    daily_sales = pd.DataFrame({
        "product_id": [56] * 10,
        "date": pd.date_range(
            start="2026-11-14",
            periods=10,
            freq="D"
        ),
        "quantity": [2, 0, 1, 0, 2, 1, 0, 3, 2, 1]
    })

    result = backtest_product_forecast(
        daily_sales,
        product_id=56
    )

    assert result["product_id"] == 56
    assert result["forecast_method"] == "rolling_7_day_average"
    assert result["backtesting_method"] == "chronological"
    assert result["evaluation"]["observations"] == 3
    assert "mae" in result["evaluation"]
    assert "rmse" in result["evaluation"]


def test_backtest_with_insufficient_history():
    daily_sales = pd.DataFrame({
        "product_id": [56] * 5,
        "date": pd.date_range(
            start="2026-11-14",
            periods=5,
            freq="D"
        ),
        "quantity": [2, 0, 1, 0, 2]
    })

    result = backtest_product_forecast(
        daily_sales,
        product_id=56
    )

    assert result["message"] == "Insufficient history for backtesting."
    assert result["historical_records"] == 5


def test_backtest_without_sales_history():
    daily_sales = pd.DataFrame(
        columns=["product_id", "date", "quantity"]
    )

    result = backtest_product_forecast(
        daily_sales,
        product_id=100
    )

    assert result["message"] == "No sales history available."
