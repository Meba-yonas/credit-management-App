import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { db, auth } from "../lib/firebase";
import { 
  collection, 
  addDoc, 
  serverTimestamp, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc,
  Timestamp
} from "firebase/firestore";
import BottomNav from "../components/BottomNav";
import { showToast } from "../components/Toast";
import type { SaleItem } from "../types";
import {
  User,
  Phone,
  DollarSign,
  CreditCard,
  Check,
  Banknote,
  Sparkles,
  Package,
  Calendar,
  Plus,
  X,
} from "lucide-react";

export default function AddSale() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultCredit = searchParams.get("credit") === "true";

  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [isCredit, setIsCredit] = useState(defaultCredit);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [currentItem, setCurrentItem] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const savedPhone = localStorage.getItem("ownerPhone");
    if (!savedPhone) {
      navigate("/");
    }
  }, [navigate]);

  const quickAmounts = [50, 100, 200, 500, 1000];

  const addItem = () => {
    if (!currentItem.trim()) return;
    setItems([...items, { name: currentItem.trim() }]);
    setCurrentItem("");
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!customer || !amount || saving) return;
    
    const amountNum = Number(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast("Please enter a valid amount", "error");
      return;
    }

    if (isCredit && items.length === 0) {
      showToast("Please add at least one item for credit sales", "error");
      return;
    }

    setSaving(true);

    const saleDate = new Date(selectedDate);
    saleDate.setHours(new Date().getHours());
    saleDate.setMinutes(new Date().getMinutes());
    const timestamp = Timestamp.fromDate(saleDate);

    const saleData = {
      customer: customer.trim(),
      phone: phone.trim() || null,
      amount: amountNum,
      isCredit,
      timestamp: timestamp,
      date: selectedDate,
      items: items.length > 0 ? items : undefined,
      shopId: auth.currentUser?.uid || "demo-shop",
      paidAmount: 0,
    };

    try {
      // For credit sales, check if customer already has outstanding credit
      if (isCredit) {
        const customerName = customer.trim().toLowerCase();
        const q = query(
          collection(db, "sales"),
          where("shopId", "==", auth.currentUser?.uid || "demo-shop"),
          where("isCredit", "==", true),
          where("customer", "==", customer.trim())
        );

        const existingCredits = await getDocs(q);
        const outstandingCredits: { docId: string; data: any; timestamp: any }[] = [];

        existingCredits.forEach((docSnap) => {
          const data = docSnap.data();
          const outstanding = (data.amount || 0) - (data.paidAmount || 0);
          
          if (outstanding > 0) {
            outstandingCredits.push({
              docId: docSnap.id,
              data,
              timestamp: data.timestamp,
            });
          }
        });

        if (outstandingCredits.length > 0) {
          // Merge with the most recent outstanding credit
          const mostRecent = outstandingCredits.sort((a, b) => {
            const timeA = a.timestamp?.toDate?.()?.getTime() || 0;
            const timeB = b.timestamp?.toDate?.()?.getTime() || 0;
            return timeB - timeA; // Most recent first
          })[0];

          const updatedAmount = (mostRecent.data.amount || 0) + amountNum;
          const existingItems = mostRecent.data.items || [];
          const updatedItems = [...existingItems, ...items];
          
          // Update with latest date
          await updateDoc(doc(db, "sales", mostRecent.docId), {
            amount: updatedAmount,
            items: updatedItems,
            timestamp: timestamp,
            date: selectedDate,
            phone: phone.trim() || mostRecent.data.phone || null, // Update phone if provided
          });
          
          showToast(
            `Credit updated for ${customer.trim()}. Total: ${updatedAmount.toLocaleString()} ETB`,
            "success"
          );
          setSuccess(true);
          setTimeout(() => {
            navigate("/dashboard");
          }, 1500);
        } else {
          // Create new credit record
          await addDoc(collection(db, "sales"), saleData);
          setSuccess(true);
          showToast("Credit sale recorded!", "success");
          setTimeout(() => {
            navigate("/dashboard");
          }, 1000);
        }
      } else {
        // For cash sales, just add new record
        await addDoc(collection(db, "sales"), saleData);
        setSuccess(true);
        showToast("Cash sale recorded!", "success");
        setTimeout(() => {
          navigate("/dashboard");
        }, 1000);
      }
    } catch (error: any) {
      console.error("Error saving sale:", error);
      showToast("Failed to save sale. Please try again.", "error");
      setSaving(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring" }}
          className="text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-24 h-24 mx-auto mb-6 rounded-full bg-success flex items-center justify-center"
          >
            <Check size={48} className="text-white" />
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-2xl font-bold text-white mb-2"
          >
            Sale Recorded!
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-gray-400"
          >
            {isCredit ? "Credit" : "Cash"} sale of {Number(amount).toLocaleString()} ETB
          </motion.p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface p-4 pb-28">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 mb-6"
      >
        <div className="p-3 rounded-2xl bg-gradient-to-br from-primary to-accent">
          <Sparkles size={24} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">New Sale</h1>
          <p className="text-gray-400 text-sm">Record a new transaction</p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-3xl p-6 border border-accent/20 space-y-5"
      >
        <div>
          <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
            <User size={16} className="text-accent" />
            Customer Name *
          </label>
          <input
            type="text"
            placeholder="Enter customer name"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            className="w-full bg-surface/50 rounded-2xl px-5 py-4 text-white placeholder-gray-500 text-lg border border-accent/20 focus:border-accent/50 transition"
          />
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
            <Phone size={16} className="text-primary" />
            Phone Number (for reminders)
          </label>
          <input
            type="tel"
            placeholder="09xxxxxxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full bg-surface/50 rounded-2xl px-5 py-4 text-white placeholder-gray-500 text-lg border border-accent/20 focus:border-accent/50 transition"
          />
        </div>

        {isCredit && (
          <div>
            <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
              <Package size={16} className="text-primary" />
              Items/Products Sold *
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Enter item name (e.g., Rice, Sugar, Oil)"
                value={currentItem}
                onChange={(e) => setCurrentItem(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
                className="flex-1 bg-surface/50 rounded-2xl px-5 py-3 text-white placeholder-gray-500 text-lg border border-accent/20 focus:border-accent/50 transition"
              />
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={addItem}
                className="bg-accent px-5 py-3 rounded-2xl text-white font-medium"
              >
                <Plus size={20} />
              </motion.button>
            </div>
            <AnimatePresence>
              {items.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {items.map((item, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-accent/20 border border-accent/40 rounded-xl px-3 py-2 flex items-center gap-2"
                    >
                      <span className="text-white text-sm">{item.name}</span>
                      <button
                        onClick={() => removeItem(index)}
                        className="text-accent hover:text-white transition"
                      >
                        <X size={14} />
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </AnimatePresence>
            {items.length === 0 && (
              <p className="text-xs text-gray-500 mt-1">
                Add items to track what was sold on credit
              </p>
            )}
          </div>
        )}

        <div>
          <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
            <Calendar size={16} className="text-primary" />
            Date *
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={new Date().toISOString().split('T')[0]}
            className="w-full bg-surface/50 rounded-2xl px-5 py-4 text-white text-lg border border-accent/20 focus:border-accent/50 transition"
          />
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm text-gray-400 mb-2">
            <DollarSign size={16} className="text-success" />
            Amount (ETB) *
          </label>
          <input
            type="number"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-surface/50 rounded-2xl px-5 py-4 text-white placeholder-gray-500 text-3xl font-bold text-center border border-accent/20 focus:border-accent/50 transition"
          />
          <div className="flex flex-wrap gap-2 mt-3">
            {quickAmounts.map((amt) => (
              <motion.button
                key={amt}
                whileTap={{ scale: 0.95 }}
                onClick={() => setAmount(amt.toString())}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                  amount === amt.toString()
                    ? "bg-accent text-white"
                    : "bg-surface/50 text-gray-400 hover:text-white"
                }`}
              >
                {amt}
              </motion.button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-400 mb-3 block">
            Payment Type
          </label>
          <div className="grid grid-cols-2 gap-3">
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsCredit(false)}
              className={`p-4 rounded-2xl border-2 transition flex flex-col items-center gap-2 ${
                !isCredit
                  ? "border-success bg-success/10"
                  : "border-surface bg-surface/50"
              }`}
            >
              <Banknote
                size={32}
                className={!isCredit ? "text-success" : "text-gray-400"}
              />
              <span
                className={`font-medium ${
                  !isCredit ? "text-success" : "text-gray-400"
                }`}
              >
                Cash
              </span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsCredit(true)}
              className={`p-4 rounded-2xl border-2 transition flex flex-col items-center gap-2 ${
                isCredit
                  ? "border-accent bg-accent/10"
                  : "border-surface bg-surface/50"
              }`}
            >
              <CreditCard
                size={32}
                className={isCredit ? "text-accent" : "text-gray-400"}
              />
              <span
                className={`font-medium ${
                  isCredit ? "text-accent" : "text-gray-400"
                }`}
              >
                Credit
              </span>
            </motion.button>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleSave}
          disabled={saving || !customer || !amount || (isCredit && items.length === 0)}
          className={`w-full py-5 rounded-2xl font-bold text-xl shadow-xl flex items-center justify-center gap-2 transition ${
            isCredit
              ? "bg-gradient-to-r from-primary to-accent"
              : "bg-gradient-to-r from-success to-emerald-500"
          } text-white disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {saving ? (
            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>
              <Check size={24} />
              {isCredit ? "Save Credit" : "Save Cash"} Sale
              {isCredit && items.length > 0 && ` (${items.length} item${items.length > 1 ? 's' : ''})`}
            </>
          )}
        </motion.button>
      </motion.div>

      <BottomNav />
    </div>
  );
}
