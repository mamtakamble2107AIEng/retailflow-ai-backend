
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def get_product_recommendations(products, target_product_id, limit=5):
    """
    Find products similar to a selected product using TF-IDF
    and cosine similarity.
    """

    if len(products) < 2:
        return []

    product_texts = [
        f"{product.name} {product.description or ''}"
        for product in products
    ]

    vectorizer = TfidfVectorizer(stop_words="english")
    product_vectors = vectorizer.fit_transform(product_texts)

    similarity_matrix = cosine_similarity(product_vectors)

    target_index = next(
        (
            index
            for index, product in enumerate(products)
            if product.id == target_product_id
        ),
        None
    )

    if target_index is None:
        return []

    similarity_scores = list(
        enumerate(similarity_matrix[target_index])
    )

    similarity_scores.sort(
        key=lambda item: item[1],
        reverse=True
    )

    recommendations = []

    for index, score in similarity_scores:
        if index == target_index or score <= 0:
            continue

        recommendations.append({
            "product": products[index],
            "similarity_score": round(float(score), 4)
        })

        if len(recommendations) >= limit:
            break

    return recommendations


def get_personalized_recommendations(
    purchased_products,
    available_products,
    limit=5
):
    """
    Recommend products based on a customer's purchase history.
    """

    if not purchased_products or not available_products:
        return []

    purchase_text = " ".join(
        f"{product.name} {product.description or ''}"
        for product in purchased_products
    )

    candidate_texts = [
        f"{product.name} {product.description or ''}"
        for product in available_products
    ]

    vectorizer = TfidfVectorizer(stop_words="english")

    all_texts = [purchase_text] + candidate_texts
    vectors = vectorizer.fit_transform(all_texts)

    similarity_scores = cosine_similarity(
        vectors[0:1],
        vectors[1:]
    )[0]

    ranked_products = sorted(
        zip(available_products, similarity_scores),
        key=lambda item: item[1],
        reverse=True
    )

    recommendations = []

    for product, score in ranked_products:
        if score <= 0:
            continue

        recommendations.append({
            "product": product,
            "similarity_score": round(float(score), 4)
        })

        if len(recommendations) >= limit:
            break

    return recommendations
