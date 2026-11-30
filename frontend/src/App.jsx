import { useEffect, useState } from "react";
import api from "./services/api";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Boxes,
  BrainCircuit,
  Settings,
  Bell,
  Search,
  TrendingUp,
  AlertTriangle,
  ChartNoAxesCombined,
  Menu,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard, id: "dashboard" },
  { name: "Products", icon: Package, id: "products" },
  { name: "Orders", icon: ShoppingCart, id: "orders" },
  { name: "Inventory", icon: Boxes, id: "inventory" },
  { name: "AI Assistant", icon: BrainCircuit, id: "ai-assistant" },
];

function App() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState("");
  // Orders Pagination
  const [orderCurrentPage, setOrderCurrentPage] = useState(1);
  const ordersPerPage = 5;

  // Orders Pagination Logic
  const orderTotalPages = Math.ceil(orders.length / ordersPerPage);

  const orderStartIndex = (orderCurrentPage - 1) * ordersPerPage;

  const currentOrders = orders.slice(
    orderStartIndex,
    orderStartIndex + ordersPerPage,
  );

  const [products, setProducts] = useState([]);
  const [productsError, setProductsError] = useState("");

  const [customers, setCustomers] = useState([]);
  const [customersError, setCustomersError] = useState("");

  // Customer Order History
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerHistory, setShowCustomerHistory] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const handleSendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;

    const question = chatInput.trim();
    const comparisonMatch = question.match(
      /compare\s+(.+?)\s+(?:and|with|vs|versus)\s+(.+)/i,
    );

    setChatMessages((previous) => [
      ...previous,
      { role: "user", content: question },
    ]);

    setChatInput("");
    setChatLoading(true);

    try {
      const isComparison = /\b(compare|comparison|versus|vs)\b/i.test(question);

      const isProductQuestion =
        /laptop|notebook|headphone|headset|earphone|mobile|phone|smartphone|monitor|display|under|below|less than|stock/i.test(
          question,
        );

      const endpoint = isComparison
        ? "/ai/product-comparison"
        : isProductQuestion
          ? "/ai/product-assistant"
          : "/ai/shopping-assistant";

      let response;

      if (isComparison) {
        if (!comparisonMatch) {
          throw new Error("Please use: Compare Product A and Product B");
        }

        response = await api.post("/ai/product-comparison", {
          product_name_1: comparisonMatch[1].trim(),
          product_name_2: comparisonMatch[2].trim(),
        });
      } else {
        response = await api.post(endpoint, {
          question,
        });
      }

      const answer = response.data.comparison || response.data.answer || "";
      const comparisonText = response.data.comparison || "";

      const comparisonProducts = comparisonText.match(
        /Product 1:\s*(.*?)\nPrice:\s*₹([\d,.]+)\nStock:\s*(\d+)\nDescription:\s*(.*?)\n\nProduct 2:\s*(.*?)\nPrice:\s*₹([\d,.]+)\nStock:\s*(\d+)\nDescription:\s*(.*?)(?=\n\nCOMPARISON RESULTS)/s,
      );

      const comparisonData = comparisonProducts
        ? {
            product1: {
              name: comparisonProducts[1],
              price: Number(comparisonProducts[2].replace(/,/g, "")),
              stock: Number(comparisonProducts[3]),
              description: comparisonProducts[4],
            },
            product2: {
              name: comparisonProducts[5],
              price: Number(comparisonProducts[6].replace(/,/g, "")),
              stock: Number(comparisonProducts[7]),
              description: comparisonProducts[8],
            },
          }
        : null;

      const productMatches = [
        ...answer.matchAll(
          /Product:\s*(.*?)\nSKU:\s*(.*?)\nPrice:\s*₹([\d,.]+)\nAvailable Stock:\s*(\d+)\nProduct ID:\s*(\d+)/g,
        ),
      ].map((match) => ({
        name: match[1],
        sku: match[2],
        price: Number(match[3].replace(/,/g, "")),
        stock: Number(match[4]),
        id: Number(match[5]),
      }));

      setChatMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: answer,
          products: productMatches,
          comparison: comparisonData,
        },
      ]);
    } catch (error) {
      console.error("Shopping Assistant API Error:", error);

      const errorMessage =
        error.response?.data?.detail || error.message || "Unknown API error";

      setChatMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `API Error: ${
            typeof errorMessage === "string"
              ? errorMessage
              : JSON.stringify(errorMessage)
          }`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };
  // Fetch Customers

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await api.get("/admin/users");
        setCustomers(response.data);
        console.log("Customers API data:", response.data);
      } catch (err) {
        setCustomersError(
          err.response?.data?.detail || "Unable to load customers.",
        );
      }
    };

    fetchCustomers();
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  // Products Pagination
  const [productCurrentPage, setProductCurrentPage] = useState(1);
  const productsPerPage = 5;

  // Customers Pagination
  const [customerCurrentPage, setCustomerCurrentPage] = useState(1);
  const customersPerPage = 5;

  const [showAddProduct, setShowAddProduct] = useState(false);

  const [editingProduct, setEditingProduct] = useState(null);
  const [showEditProduct, setShowEditProduct] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  const [newProduct, setNewProduct] = useState({
    name: "",
    sku: "",
    description: "",
    price: "",
    stock_quantity: "",
  });

  const [productActionMessage, setProductActionMessage] = useState("");

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchTerm.toLowerCase()),
  );
  // Customers Pagination Logic
  const customerTotalPages = Math.ceil(customers.length / customersPerPage);

  const customerStartIndex = (customerCurrentPage - 1) * customersPerPage;

  const currentCustomers = customers.slice(
    customerStartIndex,
    customerStartIndex + customersPerPage,
  );

  // Customer Purchase Analytics
  const customerAnalytics = customers
    .filter((customer) => customer.role === "customer")
    .map((customer) => {
      const customerOrders = orders.filter(
        (order) => order.user_id === customer.id,
      );

      const totalPurchaseValue = customerOrders
        .filter((order) => order.status !== "cancelled")
        .reduce((total, order) => total + Number(order.total_amount), 0);

      return {
        ...customer,
        totalOrders: customerOrders.length,
        totalPurchaseValue,
        customerOrders,
      };
    });

  // Products Pagination Logic
  const productTotalPages = Math.ceil(
    filteredProducts.length / productsPerPage,
  );

  const productStartIndex = (productCurrentPage - 1) * productsPerPage;

  const currentProducts = filteredProducts.slice(
    productStartIndex,
    productStartIndex + productsPerPage,
  );

  // 1. Fetch Inventory Dashboard
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get("/inventory/intelligence-dashboard");

        setDashboard(response.data);
        console.log("Dashboard API data:", response.data);
      } catch (err) {
        setError(
          err.response?.data?.detail || "Unable to load dashboard data.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  // 2. Fetch Orders
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await api.get("/admin/orders");
        setOrders(response.data);
        console.log("Orders API data:", response.data);
      } catch (err) {
        setOrdersError(err.response?.data?.detail || "Unable to load orders.");
      }
    };

    fetchOrders();
  }, []);

  // Fetch Products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get("/products");
        setProducts(response.data);
        console.log("Products API data:", response.data);
      } catch (err) {
        setProductsError(
          err.response?.data?.detail || "Unable to load products.",
        );
      }
    };

    fetchProducts();
  }, []);

  const handleEditProduct = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        name: editingProduct.name,
        sku: editingProduct.sku,
        description: editingProduct.description,
        price: Number(editingProduct.price),
        stock_quantity: Number(editingProduct.stock_quantity),
      };

      await api.put(`/products/${editingProduct.id}`, payload);

      setProductActionMessage("Product updated successfully!");

      const response = await api.get("/products");
      setProducts(response.data);

      setShowEditProduct(false);
      setEditingProduct(null);
    } catch (err) {
      setProductActionMessage(
        err.response?.data?.detail || "Unable to update product.",
      );
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        ...newProduct,
        price: Number(newProduct.price),
        stock_quantity: Number(newProduct.stock_quantity),
      };

      await api.post("/products", payload);

      setProductActionMessage("Product created successfully!");

      setNewProduct({
        name: "",
        sku: "",
        description: "",
        price: "",
        stock_quantity: "",
      });

      const response = await api.get("/products");
      setProducts(response.data);

      setShowAddProduct(false);
    } catch (err) {
      const detail = err.response?.data?.detail;

      setOrdersError(
        Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : typeof detail === "string"
            ? detail
            : "Unable to update order status.",
      );
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await api.patch(`/admin/orders/${orderId}/status`, {
        status: newStatus,
      });

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === orderId ? { ...order, status: newStatus } : order,
        ),
      );

      setProductActionMessage("Order status updated successfully!");
    } catch (err) {
      setOrdersError(
        err.response?.data?.detail || "Unable to update order status.",
      );
    }
  };

  const lowStockAlerts = dashboard?.low_stock_alerts ?? [];
  const forecastChartData = (dashboard?.inventory_alerts ?? [])
    .filter((item) => item.forecasted_demand != null)
    .map((item) => ({
      productName: item.product_name,
      currentStock: item.current_stock,
      forecastedDemand: item.forecasted_demand,
    }));
  const productSales = Object.values(
    orders.reduce((result, order) => {
      order.items.forEach((item) => {
        const product = dashboard?.inventory_alerts?.find(
          (p) => p.product_id === item.product_id,
        );

        const productName =
          product?.product_name || `Product ${item.product_id}`;

        if (!result[item.product_id]) {
          result[item.product_id] = {
            productName,
            quantitySold: 0,
            salesValue: 0,
          };
        }

        result[item.product_id].quantitySold += item.quantity;
        result[item.product_id].salesValue +=
          item.quantity * Number(item.unit_price);
      });

      return result;
    }, {}),
  ).sort((a, b) => b.quantitySold - a.quantitySold);
  const totalOrders = orders.length;

  const orderStatusData = Object.entries(
    orders.reduce((result, order) => {
      const status = order.status;

      result[status] = (result[status] || 0) + 1;

      return result;
    }, {}),
  ).map(([status, count]) => ({
    status,
    count,
  }));

  const totalRevenue = orders.reduce(
    (total, order) => total + Number(order.total_amount),
    0,
  );

  const dailySales = Object.values(
    orders.reduce((result, order) => {
      const date = order.created_at.split("T")[0];

      if (!result[date]) {
        result[date] = {
          date,
          revenue: 0,
          orders: 0,
        };
      }

      result[date].revenue += Number(order.total_amount);
      result[date].orders += 1;

      return result;
    }, {}),
  ).sort((a, b) => a.date.localeCompare(b.date));
  const stats = [
    {
      title: "Total Products",
      value: dashboard?.total_products ?? "—",
      icon: Package,
      color: "blue",
    },
    {
      title: "Total Orders",
      value: totalOrders,
      icon: ShoppingCart,
      color: "green",
    },
    {
      title: "Total Revenue",
      value: `₹${totalRevenue.toLocaleString("en-IN", {
        maximumFractionDigits: 0,
      })}`,
      icon: TrendingUp,
      color: "purple",
    },
    {
      title: "Low Stock Items",
      value: dashboard?.total_low_stock_alerts ?? "—",
      icon: AlertTriangle,
      color: "orange",
    },
    {
      title: "Forecasted Demand",
      value: dashboard?.total_forecasted_demand ?? "—",
      icon: TrendingUp,
      color: "purple",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-slate-950 text-white flex-col p-6">
        <h1 className="text-2xl font-bold text-blue-400 mb-10">
          RetailFlow AI
        </h1>

        <p className="text-xs text-slate-500 uppercase mb-4">Main Menu</p>

        <nav className="space-y-2">
          {navigation.map((item, index) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                onClick={() => {
                  setActiveSection(item.id);
                  document.getElementById(item.id)?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }}
                className={`w-full text-left flex items-center gap-3 p-3 rounded-lg cursor-pointer ${
                  activeSection === item.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:bg-slate-800"
                }`}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex items-center gap-3 text-slate-400">
          <Settings size={19} />
          Settings
        </div>
      </aside>

      {/* Main Content */}
      <main id="dashboard" className="flex-1 min-w-0 p-5 md:p-8">
        {loading && <p>Loading dashboard...</p>}

        {error && <p className="text-red-600">{error}</p>}

        {dashboard && (
          <p className="text-green-700 mb-4">
            Dashboard API connected successfully! Total products:{" "}
            {dashboard.total_products}
          </p>
        )}
        {/* Header */}
        <header className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2">
              <Menu className="md:hidden" />
              <h2 className="text-2xl font-bold text-slate-800">
                Inventory Dashboard
              </h2>
            </div>
            <p className="text-slate-500 mt-1">
              Monitor your business performance and inventory.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button className="p-3 bg-white rounded-xl shadow-sm">
              <Bell size={20} />
            </button>
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
              RF
            </div>
          </div>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-8">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200"
              >
                <div className="flex justify-between items-center">
                  <p className="text-slate-500 text-sm">{stat.title}</p>
                  <div
                    className={`p-3 rounded-xl bg-${stat.color}-100 text-${stat.color}-600`}
                  >
                    <Icon size={21} />
                  </div>
                </div>

                <h3 className="text-3xl font-bold text-slate-800 mt-4">
                  {stat.value}
                </h3>
              </div>
            );
          })}
        </section>

        {/* Analytics */}

        {/* Best-Selling Products */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <h3 className="font-bold text-lg text-slate-800 mb-5">
            Best-Selling Products
          </h3>

          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              data={productSales.slice(0, 10)}
              layout="vertical"
              margin={{ left: 30, right: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" />

              <XAxis type="number" />

              <YAxis
                type="category"
                dataKey="productName"
                width={160}
                tick={{ fontSize: 11 }}
              />

              <Tooltip />

              <Bar
                dataKey="quantitySold"
                name="Quantity Sold"
                fill="#16a34a"
                radius={[0, 5, 5, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>

        {/* Order Status Breakdown */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <h3 className="font-bold text-lg text-slate-800 mb-5">
            Order Status Breakdown
          </h3>

          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={orderStatusData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="status" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar
                dataKey="count"
                name="Number of Orders"
                fill="#2563eb"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>

        {/* Sales Revenue Analytics */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <div className="flex items-center gap-2 mb-5">
            <ChartNoAxesCombined className="text-blue-600" />
            <h3 className="font-bold text-lg text-slate-800">
              Daily Sales Revenue
            </h3>
          </div>

          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={dailySales}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip
                formatter={(value) =>
                  `₹${Number(value).toLocaleString("en-IN")}`
                }
              />
              <Legend />
              <Bar
                dataKey="revenue"
                name="Sales Revenue"
                fill="#2563eb"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>

        {/* AI Inventory Analytics */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
          {/* Chart 1: Current Stock vs Forecast */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-lg text-slate-800 mb-5">
              Current Stock vs Forecasted Demand
            </h3>

            <ResponsiveContainer width="100%" height={350}>
              <BarChart
                data={forecastChartData}
                layout="vertical"
                margin={{ left: 20, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis
                  type="category"
                  dataKey="productName"
                  width={140}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="currentStock"
                  name="Current Stock"
                  fill="#2563eb"
                  radius={[0, 4, 4, 0]}
                />
                <Bar
                  dataKey="forecastedDemand"
                  name="Forecasted Demand"
                  fill="#9333ea"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart 2: Forecasted Demand Only */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-lg text-slate-800 mb-5">
              AI Forecasted Demand by Product
            </h3>

            <ResponsiveContainer width="100%" height={350}>
              <BarChart
                data={forecastChartData}
                layout="vertical"
                margin={{ left: 20, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis
                  type="category"
                  dataKey="productName"
                  width={140}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar
                  dataKey="forecastedDemand"
                  name="Forecasted Demand"
                  fill="#16a34a"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Inventory Alerts */}
        <section
          id="inventory"
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200"
        >
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-orange-500" />
              <h3 className="font-bold text-lg text-slate-800">
                Inventory Alerts
              </h3>
            </div>

            <button className="text-blue-600 text-sm font-semibold">
              View All
            </button>
          </div>

          <div className="space-y-3">
            {lowStockAlerts.length === 0 ? (
              <p className="text-center py-8 text-slate-400">
                No low-stock alerts found.
              </p>
            ) : (
              lowStockAlerts.map((item) => (
                <div
                  key={item.product_id}
                  className="flex flex-wrap justify-between items-center gap-3 p-4 rounded-xl bg-orange-50 border border-orange-100"
                >
                  <div>
                    <h4 className="font-semibold text-slate-800">
                      {item.product_name}
                    </h4>
                    <p className="text-sm text-slate-500">
                      Product ID: {item.product_id}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-red-600">
                      Stock: {item.current_stock}
                    </p>
                    <p className="text-sm text-slate-500">
                      Minimum: {item.minimum_stock}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <footer className="text-center text-slate-400 text-sm mt-8">
          RetailFlow AI · Inventory Intelligence Platform
        </footer>

        {/* Orders Management */}
        <section
          id="orders"
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8"
        >
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-xl font-bold text-slate-800">
                Orders Management
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Monitor and manage customer orders.
              </p>
            </div>

            <span className="text-sm font-semibold text-blue-600">
              {orders.length} Orders
            </span>
          </div>

          {ordersError && <p className="text-red-600 mb-4">{ordersError}</p>}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b text-slate-500 text-sm">
                  <th className="p-3">Order ID</th>
                  <th className="p-3">Customer ID</th>
                  <th className="p-3">Order Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Order Date</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {currentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="p-3 font-semibold">#{order.id}</td>

                    <td className="p-3">{order.user_id}</td>

                    <td className="p-3 font-semibold">
                      ₹{Number(order.total_amount).toLocaleString("en-IN")}
                    </td>

                    <td className="p-3">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleUpdateOrderStatus(order.id, e.target.value)
                        }
                        className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </td>

                    <td className="p-3 text-sm text-slate-500">
                      {new Date(order.created_at).toLocaleDateString("en-IN")}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setSelectedOrder(order);
                            setShowOrderDetails(true);
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-semibold"
                        >
                          View Details
                        </button>

                        {["pending", "confirmed"].includes(order.status) && (
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {orders.length === 0 && !ordersError && (
                  <tr>
                    <td colSpan="5" className="text-center p-6 text-slate-400">
                      No orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Orders Pagination */}
          <div className="flex justify-between items-center mt-5">
            <p className="text-sm text-slate-500">
              Showing {orders.length === 0 ? 0 : orderStartIndex + 1} to{" "}
              {Math.min(orderStartIndex + ordersPerPage, orders.length)} of{" "}
              {orders.length} orders
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setOrderCurrentPage((page) => page - 1)}
                disabled={orderCurrentPage === 1}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Previous
              </button>

              <span className="px-3 py-2 text-sm">
                Page {orderCurrentPage} of {Math.max(1, orderTotalPages)}
              </span>

              <button
                onClick={() => setOrderCurrentPage((page) => page + 1)}
                disabled={orderCurrentPage >= orderTotalPages}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Customer Management */}
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-xl font-bold text-slate-800">
                Customer Management
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Manage registered customers.
              </p>
            </div>

            <span className="text-sm font-semibold text-blue-600">
              {customers.length} Customers
            </span>
          </div>

          {customersError && (
            <p className="text-red-600 mb-4">{customersError}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b text-slate-500 text-sm">
                  <th className="p-3">Customer ID</th>
                  <th className="p-3">Full Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Account Status</th>
                  <th className="p-3">Registration Date</th>
                  <th className="p-3">Total Orders</th>
                  <th className="p-3">Purchase Value</th>
                </tr>
              </thead>

              <tbody>
                {customerAnalytics
                  .slice(
                    (customerCurrentPage - 1) * customersPerPage,
                    customerCurrentPage * customersPerPage,
                  )
                  .map((customer) => (
                    <tr
                      key={customer.id}
                      className="border-b hover:bg-slate-50"
                    >
                      <td className="p-3">{customer.id}</td>
                      <td className="p-3 font-medium">{customer.full_name}</td>
                      <td className="p-3">{customer.email}</td>
                      <td className="p-3 capitalize">{customer.role}</td>
                      <td className="p-3">
                        {customer.is_active ? "Active" : "Inactive"}
                      </td>
                      <td className="p-3 font-semibold">
                        {customer.totalOrders}
                      </td>

                      <td className="p-3 font-semibold text-green-700">
                        ₹{customer.totalPurchaseValue.toLocaleString("en-IN")}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setShowCustomerHistory(true);
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-semibold"
                        >
                          View History
                        </button>
                      </td>
                    </tr>
                  ))}

                {customers.length === 0 && !customersError && (
                  <tr>
                    <td colSpan="9" className="text-center p-6 text-slate-400">
                      No customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Customer Pagination */}
          <div className="flex justify-between items-center mt-5">
            <p className="text-sm text-slate-500">
              Showing {customers.length === 0 ? 0 : customerStartIndex + 1} to{" "}
              {Math.min(
                customerStartIndex + customersPerPage,
                customers.length,
              )}{" "}
              of {customerAnalytics.length} Customers
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setCustomerCurrentPage((page) => page - 1)}
                disabled={customerCurrentPage === 1}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Previous
              </button>

              <span className="px-3 py-2 text-sm">
                Page {customerCurrentPage} of {Math.max(1, customerTotalPages)}
              </span>

              <button
                onClick={() => setCustomerCurrentPage((page) => page + 1)}
                disabled={customerCurrentPage >= customerTotalPages}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* Customer Order History Popup */}
        {showCustomerHistory && selectedCustomer && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-xl font-bold text-slate-800">
                    Order History
                  </h3>
                  <p className="text-sm text-slate-500">
                    {selectedCustomer.full_name} · {selectedCustomer.email}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowCustomerHistory(false);
                    setSelectedCustomer(null);
                  }}
                  className="text-slate-500 hover:text-red-600 text-2xl"
                >
                  &times;
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-xl">
                  <p className="text-sm text-slate-500">Total Orders</p>
                  <p className="text-xl font-bold">
                    {selectedCustomer.totalOrders}
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl">
                  <p className="text-sm text-slate-500">Purchase Value</p>
                  <p className="text-xl font-bold text-green-700">
                    ₹
                    {selectedCustomer.totalPurchaseValue.toLocaleString(
                      "en-IN",
                    )}
                  </p>
                </div>
              </div>

              <h4 className="font-bold text-slate-800 mb-3">Customer Orders</h4>

              <div className="space-y-3">
                {selectedCustomer.customerOrders.length === 0 ? (
                  <p className="text-center text-slate-400 py-8">
                    This customer has not placed any orders.
                  </p>
                ) : (
                  selectedCustomer.customerOrders.map((order) => (
                    <div
                      key={order.id}
                      className="border border-slate-200 rounded-xl p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-3 mb-3">
                        <div>
                          <p className="font-bold text-slate-800">
                            Order #{order.id}
                          </p>
                          <p className="text-sm text-slate-500">
                            {new Date(order.created_at).toLocaleDateString(
                              "en-IN",
                            )}
                          </p>
                        </div>

                        <div
                          className="
                        text-right"
                        >
                          <p className="font-bold text-green-700">
                            ₹
                            {Number(order.total_amount).toLocaleString("en-IN")}
                          </p>
                          <p className="text-sm capitalize text-slate-500">
                            {order.status}
                          </p>
                        </div>
                      </div>

                      <div className="text-sm text-slate-600">
                        {(order.items ?? []).map((item) => {
                          const product = products.find(
                            (p) => p.id === item.product_id,
                          );

                          return (
                            <div
                              key={item.id}
                              className="flex justify-between py-1"
                            >
                              <span>
                                {product?.name || `Product ${item.product_id}`}{" "}
                                × {item.quantity}
                              </span>

                              <span>
                                ₹
                                {(
                                  item.quantity * Number(item.unit_price)
                                ).toLocaleString("en-IN")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                onClick={() => {
                  setShowCustomerHistory(false);
                  setSelectedCustomer(null);
                }}
                className="w-full mt-6 bg-slate-800 hover:bg-slate-900 text-white p-3 rounded-lg font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Order Details Popup */}
        {showOrderDetails && selectedOrder && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-xl font-bold text-slate-800">
                    Order #{selectedOrder.id}
                  </h3>
                  <p className="text-sm text-slate-500">
                    Customer ID: {selectedOrder.user_id}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowOrderDetails(false);
                    setSelectedOrder(null);
                  }}
                  className="text-slate-500 hover:text-red-600 text-2xl"
                >
                  &times;
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-xl">
                  <p className="text-sm text-slate-500">Order Status</p>
                  <p className="font-bold capitalize">{selectedOrder.status}</p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl">
                  <p className="text-sm text-slate-500">Order Total</p>
                  <p className="font-bold text-green-700">
                    ₹
                    {Number(selectedOrder.total_amount).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              <h4 className="font-bold text-slate-800 mb-3">Ordered Items</h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left mb-6">
                  <thead>
                    <tr className="border-b text-sm text-slate-500">
                      <th className="p-3">Product ID</th>
                      <th className="p-3">Quantity</th>
                      <th className="p-3">Unit Price</th>
                      <th className="p-3">Subtotal</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(selectedOrder.items ?? []).map((item) => (
                      <tr key={item.id} className="border-b">
                        <td className="p-3 font-medium">
                          {products.find((p) => p.id === item.product_id)
                            ?.name || `Product ${item.product_id}`}
                        </td>
                        <td className="p-3">{item.quantity}</td>
                        <td className="p-3">
                          ₹{Number(item.unit_price).toLocaleString("en-IN")}
                        </td>
                        <td className="p-3 font-semibold">
                          ₹
                          {(
                            item.quantity * Number(item.unit_price)
                          ).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                onClick={() => {
                  setShowOrderDetails(false);
                  setSelectedOrder(null);
                }}
                className="w-full bg-slate-800 hover:bg-slate-900 text-white p-3 rounded-lg font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Products Management */}
        <section
          id="products"
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8"
        >
          <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-800">
                  Products Management
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Manage your product inventory.
                </p>
              </div>

              <button
                onClick={() => setShowAddProduct(!showAddProduct)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-semibold"
              >
                {showAddProduct ? "Close Form" : "+ Add Product"}
              </button>
            </div>

            {productActionMessage && (
              <p className="mb-4 text-sm text-green-700">
                {productActionMessage}
              </p>
            )}

            {showAddProduct && (
              <form
                onSubmit={handleAddProduct}
                className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 p-5 bg-slate-50 rounded-xl"
              >
                <input
                  placeholder="Product Name"
                  value={newProduct.name}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, name: e.target.value })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  placeholder="SKU"
                  value={newProduct.sku}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, sku: e.target.value })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  placeholder="Price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={newProduct.price}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, price: e.target.value })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  placeholder="Stock Quantity"
                  type="number"
                  min="0"
                  step="1"
                  value={newProduct.stock_quantity}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      stock_quantity: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <textarea
                  placeholder="Product Description"
                  value={newProduct.description}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      description: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg md:col-span-2"
                  rows="3"
                />

                <button
                  type="submit"
                  className="bg-green-600 hover:bg-green-700 text-white p-3 rounded-lg font-semibold md:col-span-2"
                >
                  Save Product
                </button>
              </form>
            )}
            {showEditProduct && editingProduct && (
              <form
                onSubmit={handleEditProduct}
                className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 p-5 bg-blue-50 rounded-xl"
              >
                <input
                  placeholder="Product Name"
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      name: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  placeholder="SKU"
                  value={editingProduct.sku}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      sku: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  type="number"
                  placeholder="Price"
                  min="0.01"
                  step="0.01"
                  value={editingProduct.price}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      price: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <input
                  type="number"
                  placeholder="Stock Quantity"
                  min="0"
                  step="1"
                  value={editingProduct.stock_quantity}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stock_quantity: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg"
                  required
                />

                <textarea
                  placeholder="Product Description"
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      description: e.target.value,
                    })
                  }
                  className="border p-3 rounded-lg md:col-span-2"
                  rows="3"
                />

                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-lg font-semibold md:col-span-2"
                >
                  Update Product
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowEditProduct(false);
                    setEditingProduct(null);
                  }}
                  className="bg-slate-500 hover:bg-slate-600 text-white p-3 rounded-lg font-semibold md:col-span-2"
                >
                  Cancel
                </button>
              </form>
            )}

            <span className="text-sm font-semibold text-blue-600">
              {filteredProducts.length} Products
            </span>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search
              className="absolute left-3 top-3 text-slate-400"
              size={19}
            />

            <input
              type="text"
              placeholder="Search by product name or SKU..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setProductCurrentPage(1);
              }}
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Products Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-sm">
                  <th className="p-3">Serial No</th>
                  <th className="p-3">Product Name</th>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {currentProducts.map((product) => (
                  <tr
                    key={product.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="p-3">{product.id}</td>
                    <td className="p-3 font-medium text-slate-800">
                      {product.name}
                    </td>
                    <td className="p-3 text-slate-500">{product.sku}</td>
                    <td className="p-3 font-semibold">
                      ₹{Number(product.price).toLocaleString("en-IN")}
                    </td>
                    <td className="p-3">{product.stock_quantity ?? 0}</td>
                    <td className="p-3">
                      <button
                        onClick={() => {
                          setEditingProduct({
                            id: product.id,
                            name: product.name,
                            sku: product.sku,
                            description: product.description ?? "",
                            price: product.price,
                            stock_quantity: product.stock_quantity,
                          });

                          setShowEditProduct(true);
                          setShowAddProduct(false);
                          setProductActionMessage("");
                        }}
                        className="text-blue-600 font-semibold"
                      >
                        Edit
                      </button>

                      <button className="text-red-600 font-semibold ml-3">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan="5" className="text-center p-6 text-slate-400">
                      No products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Products Pagination */}
          <div className="flex justify-between items-center mt-5">
            <p className="text-sm text-slate-500">
              Showing{" "}
              {filteredProducts.length === 0 ? 0 : productStartIndex + 1} to{" "}
              {Math.min(
                productStartIndex + productsPerPage,
                filteredProducts.length,
              )}{" "}
              of {filteredProducts.length} products
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setProductCurrentPage((page) => page - 1)}
                disabled={productCurrentPage === 1}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Previous
              </button>

              <span className="px-3 py-2 text-sm">
                Page {productCurrentPage} of {Math.max(1, productTotalPages)}
              </span>

              <button
                onClick={() => setProductCurrentPage((page) => page + 1)}
                disabled={productCurrentPage >= productTotalPages}
                className="px-4 py-2 border rounded-lg disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>
        {/* AI SHOPPING ASSISTANT */}
        <section
          id="ai-assistant"
          className="bg-white rounded-xl shadow-sm p-6 mt-6"
        >
          <div className="flex items-center gap-3 mb-5">
            <BrainCircuit size={28} className="text-purple-600" />
            <div>
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-800">
                  AI Shopping Assistant
                </h2>

                <button
                  onClick={() => {
                    setChatMessages([]);
                    setChatInput("");
                  }}
                  className="text-sm text-red-600 hover:text-red-800 border border-red-200 rounded-lg px-3 py-2"
                >
                  Clear Chat
                </button>
              </div>
              <p className="text-sm text-gray-500">
                Ask questions about delivery, returns and refunds.
              </p>
            </div>
          </div>

          <div className="h-80 overflow-y-auto border rounded-lg p-4 mb-4 space-y-4">
            {chatMessages.length === 0 && (
              <p className="text-gray-400 text-center mt-24">
                Hello! How can I help you with your shopping today?
              </p>
            )}

            {chatMessages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 text-sm ${
                    message.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {!message.products?.length && !message.comparison && (
                    <div>{message.content}</div>
                  )}

                  {message.products?.length > 0 && (
                    <div className="mt-3 space-y-3">
                      {message.products.map((product) => (
                        <div
                          key={product.id}
                          className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm"
                        >
                          <h3 className="font-bold text-gray-800">
                            {product.name}
                          </h3>

                          <p className="text-sm text-gray-500">
                            SKU: {product.sku}
                          </p>
                          <div className="flex flex-wrap gap-2 mt-3">
                            {[
                              "Show me laptops under 50000",
                              "Find headphones below 3000",
                              "What is your return policy?",
                              "What is your delivery time?",
                            ].map((question, index) => (
                              <button
                                key={index}
                                onClick={() => {
                                  setChatInput(question);
                                }}
                                className="text-xs border border-blue-200 text-blue-700 rounded-full px-3 py-2 hover:bg-blue-50"
                              >
                                {question}
                              </button>
                            ))}
                          </div>
                          <p className="text-lg font-bold text-blue-600 mt-2">
                            ₹{product.price.toLocaleString("en-IN")}
                          </p>

                          <div className="flex justify-between text-sm text-gray-600 mt-2">
                            <span>Stock: {product.stock}</span>
                            <span>Product ID: {product.id}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {message.comparison && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        message.comparison.product1,
                        message.comparison.product2,
                      ].map((product, index) => {
                        const isCheaper =
                          product.price ===
                          Math.min(
                            message.comparison.product1.price,
                            message.comparison.product2.price,
                          );

                        return (
                          <div
                            key={index}
                            className={`border rounded-xl p-4 ${
                              isCheaper
                                ? "border-green-400 bg-green-50"
                                : "border-gray-200 bg-white"
                            }`}
                          >
                            {isCheaper && (
                              <span className="text-xs font-semibold text-green-700">
                                CHEAPER OPTION
                              </span>
                            )}

                            <h3 className="font-bold text-gray-800 mt-2">
                              {product.name}
                            </h3>

                            <p className="text-xl font-bold text-blue-600 mt-3">
                              ₹{product.price.toLocaleString("en-IN")}
                            </p>

                            <p className="text-sm text-gray-600 mt-2">
                              Available stock: {product.stock}
                            </p>

                            <p className="text-sm text-gray-500 mt-2">
                              {product.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {message.comparison && (
                    <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
                      <h3 className="font-bold text-gray-800 mb-3">
                        Comparison Summary
                      </h3>

                      <div className="space-y-2 text-sm text-gray-700">
                        <p>
                          <strong>Cheaper product:</strong>{" "}
                          {message.comparison.product1.price <=
                          message.comparison.product2.price
                            ? message.comparison.product1.name
                            : message.comparison.product2.name}
                        </p>

                        <p>
                          <strong>Higher stock:</strong>{" "}
                          {message.comparison.product1.stock >=
                          message.comparison.product2.stock
                            ? message.comparison.product1.name
                            : message.comparison.product2.name}
                        </p>

                        <p>
                          <strong>Price difference:</strong> ₹
                          {Math.abs(
                            message.comparison.product1.price -
                              message.comparison.product2.price,
                          ).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-lg px-5 py-3 flex gap-1">
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></span>
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:150ms]"></span>
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce [animation-delay:300ms]"></span>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSendMessage();
              }}
              placeholder="Ask about delivery, returns or refunds..."
              className="flex-1 border rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
            />

            <button
              onClick={handleSendMessage}
              disabled={chatLoading || !chatInput.trim()}
              className="bg-blue-600 text-white px-6 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
