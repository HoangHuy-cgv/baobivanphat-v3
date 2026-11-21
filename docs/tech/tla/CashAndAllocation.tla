---- MODULE CashAndAllocation ----
EXTENDS Naturals, TLC

CONSTANTS Receipts, Payments, SalesOrders, PurchaseOrders, PrintJobs, Amount

None == "none"
Vouchers == Receipts \cup Payments
Targets == SalesOrders \cup PurchaseOrders \cup PrintJobs
VoucherStates == {"draft", "posted", "cancel"}

VARIABLES
  vState, allocated, unallocated, refunded, allocTarget,
  orderState, poState, poReceived, jobState, jobReturns,
  receivable, payable, jobPayable

vars == <<vState, allocated, unallocated, refunded, allocTarget,
          orderState, poState, poReceived, jobState, jobReturns,
          receivable, payable, jobPayable>>

Init ==
  /\ vState = [v \in Vouchers |-> "draft"]
  /\ allocated = [v \in Vouchers |-> 0]
  /\ unallocated = [v \in Vouchers |-> Amount]
  /\ refunded = [v \in Vouchers |-> 0]
  /\ allocTarget = [v \in Vouchers |-> None]
  /\ orderState = [o \in SalesOrders |-> "draft"]
  /\ poState = [p \in PurchaseOrders |-> "ordered"]
  /\ poReceived = [p \in PurchaseOrders |-> 0]
  /\ jobState = [j \in PrintJobs |-> "sent"]
  /\ jobReturns = [j \in PrintJobs |-> 0]
  /\ receivable = [o \in SalesOrders |-> Amount]
  /\ payable = [p \in PurchaseOrders |-> Amount]
  /\ jobPayable = [j \in PrintJobs |-> Amount]

TypeOK ==
  /\ vState \in [Vouchers -> VoucherStates]
  /\ allocated \in [Vouchers -> 0..Amount]
  /\ unallocated \in [Vouchers -> 0..Amount]
  /\ refunded \in [Vouchers -> 0..Amount]
  /\ allocTarget \in [Vouchers -> Targets \cup {None}]
  /\ orderState \in [SalesOrders -> {"draft", "sale", "cancel"}]
  /\ poState \in [PurchaseOrders -> {"ordered", "partial_receipt", "received", "cancel"}]
  /\ poReceived \in [PurchaseOrders -> Nat]
  /\ jobState \in [PrintJobs -> {"sent", "partial", "closed", "cancel"}]
  /\ jobReturns \in [PrintJobs -> Nat]
  /\ receivable \in [SalesOrders -> Nat]
  /\ payable \in [PurchaseOrders -> Nat]
  /\ jobPayable \in [PrintJobs -> Nat]

EffectiveReceiptFor(o) ==
  \E r \in Receipts :
    vState[r] = "posted" /\ allocTarget[r] = o /\ allocated[r] > 0

EffectivePaymentTo(t) ==
  \E p \in Payments :
    vState[p] = "posted" /\ allocTarget[p] = t /\ allocated[p] > 0

Post(v) ==
  /\ vState[v] = "draft"
  /\ vState' = [vState EXCEPT ![v] = "posted"]
  /\ UNCHANGED <<allocated, unallocated, refunded, allocTarget, orderState, poState, poReceived,
                 jobState, jobReturns, receivable, payable, jobPayable>>

CancelVoucher(v) ==
  /\ vState[v] /= "cancel"
  /\ vState' = [vState EXCEPT ![v] = "cancel"]
  /\ UNCHANGED <<allocated, unallocated, refunded, allocTarget, orderState, poState, poReceived,
                 jobState, jobReturns, receivable, payable, jobPayable>>

AllocateReceipt(r, o) ==
  /\ r \in Receipts
  /\ vState[r] = "posted"
  /\ allocTarget[r] = None
  /\ orderState[o] /= "cancel"
  /\ unallocated[r] > 0
  /\ receivable[o] > 0
  /\ allocated' = [allocated EXCEPT ![r] = allocated[r] + 1]
  /\ unallocated' = [unallocated EXCEPT ![r] = unallocated[r] - 1]
  /\ allocTarget' = [allocTarget EXCEPT ![r] = o]
  /\ receivable' = [receivable EXCEPT ![o] = receivable[o] - 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 payable, jobPayable>>

UnlinkReceipt(r, o) ==
  /\ r \in Receipts
  /\ vState[r] = "posted"
  /\ allocTarget[r] = o
  /\ o \in SalesOrders
  /\ allocated[r] > 0
  /\ allocated' = [allocated EXCEPT ![r] = allocated[r] - 1]
  /\ unallocated' = [unallocated EXCEPT ![r] = unallocated[r] + 1]
  /\ allocTarget' = [allocTarget EXCEPT ![r] = None]
  /\ receivable' = [receivable EXCEPT ![o] = receivable[o] + 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 payable, jobPayable>>

RefundReceipt(r) ==
  /\ r \in Receipts
  /\ vState[r] = "posted"
  /\ unallocated[r] > 0
  /\ refunded' = [refunded EXCEPT ![r] = refunded[r] + 1]
  /\ unallocated' = [unallocated EXCEPT ![r] = unallocated[r] - 1]
  /\ UNCHANGED <<vState, allocated, allocTarget, orderState, poState, poReceived, jobState,
                 jobReturns, receivable, payable, jobPayable>>

AllocatePurchasePayment(p, target) ==
  /\ p \in Payments
  /\ target \in PurchaseOrders
  /\ vState[p] = "posted"
  /\ allocTarget[p] = None
  /\ poState[target] /= "cancel"
  /\ unallocated[p] > 0
  /\ payable[target] > 0
  /\ allocated' = [allocated EXCEPT ![p] = allocated[p] + 1]
  /\ unallocated' = [unallocated EXCEPT ![p] = unallocated[p] - 1]
  /\ allocTarget' = [allocTarget EXCEPT ![p] = target]
  /\ payable' = [payable EXCEPT ![target] = payable[target] - 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 receivable, jobPayable>>

AllocatePrintPayment(p, target) ==
  /\ p \in Payments
  /\ target \in PrintJobs
  /\ vState[p] = "posted"
  /\ allocTarget[p] = None
  /\ jobState[target] /= "cancel"
  /\ unallocated[p] > 0
  /\ jobPayable[target] > 0
  /\ allocated' = [allocated EXCEPT ![p] = allocated[p] + 1]
  /\ unallocated' = [unallocated EXCEPT ![p] = unallocated[p] - 1]
  /\ allocTarget' = [allocTarget EXCEPT ![p] = target]
  /\ jobPayable' = [jobPayable EXCEPT ![target] = jobPayable[target] - 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 receivable, payable>>

UnlinkPurchasePayment(p, target) ==
  /\ p \in Payments
  /\ target \in PurchaseOrders
  /\ vState[p] = "posted"
  /\ allocTarget[p] = target
  /\ allocated[p] > 0
  /\ allocated' = [allocated EXCEPT ![p] = allocated[p] - 1]
  /\ unallocated' = [unallocated EXCEPT ![p] = unallocated[p] + 1]
  /\ allocTarget' = [allocTarget EXCEPT ![p] = None]
  /\ payable' = [payable EXCEPT ![target] = payable[target] + 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 receivable, jobPayable>>

UnlinkPrintPayment(p, target) ==
  /\ p \in Payments
  /\ target \in PrintJobs
  /\ vState[p] = "posted"
  /\ allocTarget[p] = target
  /\ allocated[p] > 0
  /\ allocated' = [allocated EXCEPT ![p] = allocated[p] - 1]
  /\ unallocated' = [unallocated EXCEPT ![p] = unallocated[p] + 1]
  /\ allocTarget' = [allocTarget EXCEPT ![p] = None]
  /\ jobPayable' = [jobPayable EXCEPT ![target] = jobPayable[target] + 1]
  /\ UNCHANGED <<vState, refunded, orderState, poState, poReceived, jobState, jobReturns,
                 receivable, payable>>

VStep(v) ==
  \/ Post(v)
  \/ CancelVoucher(v)
  \/ (v \in Receipts /\ \E o \in SalesOrders :
        (AllocateReceipt(v, o) \/ UnlinkReceipt(v, o) \/ RefundReceipt(v)))
  \/ (v \in Payments /\ \E t \in PurchaseOrders :
        (AllocatePurchasePayment(v, t) \/ UnlinkPurchasePayment(v, t)))
  \/ (v \in Payments /\ \E t \in PrintJobs :
        (AllocatePrintPayment(v, t) \/ UnlinkPrintPayment(v, t)))

ReceivePurchase(p) ==
  /\ poState[p] \in {"ordered", "partial_receipt"}
  /\ poReceived[p] = 0
  /\ poReceived' = [poReceived EXCEPT ![p] = 1]
  /\ poState' = [poState EXCEPT ![p] = "partial_receipt"]
  /\ UNCHANGED <<vState, allocated, unallocated, refunded, allocTarget, orderState, jobState,
                 jobReturns, receivable, payable, jobPayable>>

RecordJobReturn(j) ==
  /\ jobState[j] \in {"sent", "partial"}
  /\ jobReturns[j] = 0
  /\ jobReturns' = [jobReturns EXCEPT ![j] = 1]
  /\ jobState' = [jobState EXCEPT ![j] = "partial"]
  /\ UNCHANGED <<vState, allocated, unallocated, refunded, allocTarget, orderState, poState,
                 poReceived, receivable, payable, jobPayable>>

CancelDraftOrder(o) ==
  /\ orderState[o] = "draft"
  /\ ~EffectiveReceiptFor(o)
  /\ orderState' = [orderState EXCEPT ![o] = "cancel"]
  /\ UNCHANGED <<vState, allocated, unallocated, refunded, allocTarget, poState, poReceived,
                 jobState, jobReturns, receivable, payable, jobPayable>>

CancelPurchaseOrder(p) ==
  /\ poState[p] \in {"ordered", "partial_receipt"}
  /\ poReceived[p] = 0
  /\ ~EffectivePaymentTo(p)
  /\ poState' = [poState EXCEPT ![p] = "cancel"]
  /\ UNCHANGED <<vState, allocated, unallocated, refunded, allocTarget, orderState, poReceived,
                 jobState, jobReturns, receivable, payable, jobPayable>>

CancelPrintJob(j) ==
  /\ jobState[j] \in {"sent", "partial"}
  /\ jobReturns[j] = 0
  /\ ~EffectivePaymentTo(j)
  /\ jobState' = [jobState EXCEPT ![j] = "cancel"]
  /\ UNCHANGED <<vState, allocated, unallocated, refunded, allocTarget, orderState, poState,
                 poReceived, jobReturns, receivable, payable, jobPayable>>

Terminated ==
  /\ \A v \in Vouchers : vState[v] \in {"posted", "cancel"}
  /\ UNCHANGED vars

Next ==
  \/ \E v \in Vouchers : VStep(v)
  \/ \E p \in PurchaseOrders : ReceivePurchase(p)
  \/ \E j \in PrintJobs : RecordJobReturn(j)
  \/ \E o \in SalesOrders : CancelDraftOrder(o)
  \/ \E p \in PurchaseOrders : CancelPurchaseOrder(p)
  \/ \E j \in PrintJobs : CancelPrintJob(j)
  \/ Terminated

Fair == \A v \in Vouchers : WF_vars(VStep(v))

Spec == Init /\ [][Next]_vars /\ Fair

ReceiptConservation ==
  /\ \A r \in Receipts :
       vState[r] = "posted" => Amount = allocated[r] + unallocated[r] + refunded[r]
  /\ \A p \in Payments :
       vState[p] = "posted" => Amount = allocated[p] + unallocated[p]

NoEffectiveAllocationToCancelled ==
  \A v \in Vouchers :
    (vState[v] = "posted" /\ allocated[v] > 0) =>
      /\ allocTarget[v] \in Targets
      /\ (allocTarget[v] \in SalesOrders => orderState[allocTarget[v]] /= "cancel")
      /\ (allocTarget[v] \in PurchaseOrders => poState[allocTarget[v]] /= "cancel")
      /\ (allocTarget[v] \in PrintJobs => jobState[allocTarget[v]] /= "cancel")

NonNegativeReceivableAndPayable ==
  /\ \A o \in SalesOrders : receivable[o] >= 0
  /\ \A p \in PurchaseOrders : payable[p] >= 0
  /\ \A j \in PrintJobs : jobPayable[j] >= 0

VoucherProgress ==
  \A v \in Vouchers :
    vState[v] = "draft" ~> vState[v] \in {"posted", "cancel"}

====
