
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

products = [
    "Apple laptop with powerful processor",
    "Dell laptop with powerful processor",
    "Wireless audio headphones"
]

# Convert product descriptions into numerical vectors
vectorizer = TfidfVectorizer()
product_vectors = vectorizer.fit_transform(products)

# Calculate similarity between products
similarity_matrix = cosine_similarity(product_vectors)

# Display results
for i in range(len(products)):
    for j in range(i + 1, len(products)):
        score = similarity_matrix[i][j] * 100

        print(f"\nProduct 1: {products[i]}")
        print(f"Product 2: {products[j]}")
        print(f"Similarity: {score:.2f}%")
