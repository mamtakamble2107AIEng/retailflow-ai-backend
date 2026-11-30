
from app.shopping_assistant import answer_shopping_question


question = "How many days does delivery take, and what is the return policy?"

answer = answer_shopping_question(question)

print("\nCustomer Question:")
print(question)

print("\nRetailFlow AI Answer:")
print(answer)

