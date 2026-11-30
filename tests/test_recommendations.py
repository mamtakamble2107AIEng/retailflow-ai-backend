
from types import SimpleNamespace

from app.recommendations import get_product_recommendations


def test_recommendations_returns_similar_products():
    products = [
        SimpleNamespace(
            id=1,
            name="Apple Laptop",
            description="Powerful laptop with fast processor"
        ),
        SimpleNamespace(
            id=2,
            name="Dell Laptop",
            description="Laptop with powerful processor"
        ),
        SimpleNamespace(
            id=3,
            name="Wireless Headphones",
            description="Bluetooth audio headphones"
        )
    ]

    results = get_product_recommendations(
        products,
        target_product_id=1
    )

    assert len(results) > 0
    assert results[0]["product"].id == 2


def test_recommendations_excludes_selected_product():
    products = [
        SimpleNamespace(
            id=1,
            name="Apple Laptop",
            description="Powerful laptop"
        ),
        SimpleNamespace(
            id=2,
            name="Dell Laptop",
            description="Powerful laptop"
        )
    ]

    results = get_product_recommendations(products, 1)

    assert all(
        item["product"].id != 1
        for item in results
    )


def test_recommendations_handles_empty_product_list():
    results = get_product_recommendations([], 1)

    assert results == []

def test_personalized_recommendations_returns_similar_products():
    from app.recommendations import get_personalized_recommendations

    purchased_products = [
        SimpleNamespace(
            id=1,
            name="Apple Laptop",
            description="Powerful laptop with fast processor"
        )
    ]

    available_products = [
        SimpleNamespace(
            id=2,
            name="Dell Laptop",
            description="Laptop with powerful processor"
        ),
        SimpleNamespace(
            id=3,
            name="Wireless Headphones",
            description="Bluetooth audio headphones"
        )
    ]

    results = get_personalized_recommendations(
        purchased_products,
        available_products
    )

    assert len(results) > 0
    assert results[0]["product"].id == 2


def test_personalized_recommendations_handles_empty_history():
    from app.recommendations import get_personalized_recommendations

    results = get_personalized_recommendations(
        purchased_products=[],
        available_products=[]
    )

    assert results == []
