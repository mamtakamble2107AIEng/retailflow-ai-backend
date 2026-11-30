
import os
import re

from langchain_ollama import ChatOllama
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.models import Product
from app.shopping_policies import SHOPPING_POLICIES


llm = ChatOllama(
    model="qwen2.5:0.5b",
    temperature=0.3,
    base_url=os.getenv(
        "OLLAMA_BASE_URL",
        "http://localhost:11434"
    )
)


def answer_shopping_question(question: str) -> str:
    """Answer general shopping questions using demo policies."""

    prompt = f"""
You are RetailFlow AI Shopping Assistant.

IMPORTANT BUSINESS POLICIES:
1. Delivery takes 3-5 business days.
2. Returns are accepted within 7 days.
3. Refunds take 5-7 business days after approval.

CUSTOMER QUESTION:
{question}

Answer directly. Use only the policies provided.
Do not invent business rules. Keep the answer short.
"""

    response = llm.invoke(prompt)
    return response.content.strip()


def answer_product_question(
    question: str,
    db: Session
) -> str:
    """Find relevant products using database filters."""

    query = db.query(Product).filter(
        Product.stock_quantity > 0
    )

    question_lower = question.lower()

    # 1. Detect product category
    categories = {
        "laptop": ["laptop", "notebook"],
        "headphone": ["headphone", "headset", "earphone"],
        "mobile": ["mobile", "phone", "smartphone"],
        "monitor": ["monitor", "display"]
    }

    for category, keywords in categories.items():
        if any(word in question_lower for word in keywords):
            query = query.filter(
                or_(
                    Product.name.ilike(f"%{category}%"),
                    Product.description.ilike(f"%{category}%")
                )
            )
            break

    # 2. Detect maximum price
    budget_match = re.search(
        r"(?:under|below|less than|cheaper than)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)",
        question_lower
    )

    if budget_match:
        budget = float(budget_match.group(1).replace(",", ""))
        query = query.filter(Product.price <= budget)

    # 3. Detect minimum stock quantity
    stock_match = re.search(
        r"(?:stock greater than|stock above|more than)\s*(\d+)",
        question_lower
    )

    if stock_match:
        minimum_stock = int(stock_match.group(1))
        query = query.filter(
            Product.stock_quantity > minimum_stock
        )

    # 4. Retrieve matching products
    products = query.order_by(Product.price).limit(20).all()

    if not products:
        return "Sorry, no matching products are currently available."

    product_context = "\n".join(
        [
            f"""
Product ID: {product.id}
Name: {product.name}
SKU: {product.sku}
Description: {product.description or "Not available"}
Price: ₹{product.price}
Stock: {product.stock_quantity}
"""
            for product in products
        ]
    )

    prompt = f"""
You are RetailFlow AI, an e-commerce shopping assistant.

MATCHING PRODUCTS FROM THE DATABASE:
{product_context}

CUSTOMER QUESTION:
{question}

RULES:
- Recommend only products in the supplied list.
- Use actual product names and prices.
- Never invent product features, prices or stock.
- Compare products using the supplied information only.
- If no matching products exist, say so.
- Keep your answer friendly and concise.

ANSWER:
"""

    return "\n\n".join(
        [
            f"Product: {product.name}\n"
            f"SKU: {product.sku}\n"
            f"Price: ₹{product.price}\n"
            f"Available Stock: {product.stock_quantity}\n"
            f"Product ID: {product.id}"
            for product in products
        ]
    )


def compare_products(
    product_name_1: str,
    product_name_2: str,
    db: Session
) -> str:
    """Compare two products using actual database records."""

    product_1 = (
        db.query(Product)
        .filter(Product.name.ilike(f"%{product_name_1}%"))
        .first()
    )

    product_2 = (
        db.query(Product)
        .filter(Product.name.ilike(f"%{product_name_2}%"))
        .first()
    )

    if not product_1:
        return f"Product not found: {product_name_1}"

    if not product_2:
        return f"Product not found: {product_name_2}"

    cheaper = (
        product_1.name
        if product_1.price < product_2.price
        else product_2.name
        if product_2.price < product_1.price
        else "Both products have the same price"
    )

    higher_stock = (
        product_1.name
        if product_1.stock_quantity > product_2.stock_quantity
        else product_2.name
        if product_2.stock_quantity > product_1.stock_quantity
        else "Both products have equal stock"
    )

    return f"""
PRODUCT COMPARISON

Product 1: {product_1.name}
Price: ₹{product_1.price}
Stock: {product_1.stock_quantity}
Description: {product_1.description or "Not available"}

Product 2: {product_2.name}
Price: ₹{product_2.price}
Stock: {product_2.stock_quantity}
Description: {product_2.description or "Not available"}

COMPARISON RESULTS

Cheaper product: {cheaper}
Higher stock: {higher_stock}
Price difference: ₹{abs(product_1.price - product_2.price)}
"""
