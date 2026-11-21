---- MODULE OrderAndFulfillment ----
EXTENDS Naturals, TLC

CONSTANTS SalesOrders, PurchaseOrders, PrintJobs, OrderAmount

OrderedQty == 2
SentQty == 1

SalesTerminal == {"cancel"}
PurchaseTerminal == {"received", "cancel"}
PrintTerminal == {"closed", "cancel"}
PurchaseOpen == {"ordered", "partial_receipt"}
PrintOpen == {"job_draft", "sent", "partial"}

VARIABLES
  soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
  completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState,
  jobReturned, jobDamaged

vars == <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
          completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState,
          jobReturned, jobDamaged>>

Init ==
  /\ soState = [o \in SalesOrders |-> "draft"]
  /\ paymentMode \in [SalesOrders -> {"prepaid", "postpaid", "credit"}]
  /\ depositPaid = [o \in SalesOrders |-> FALSE]
  /\ toolPaid = [o \in SalesOrders |-> FALSE]
  /\ receivable = [o \in SalesOrders |-> 0]
  /\ liveChildren = [o \in SalesOrders |-> 0]
  /\ allDelivered = [o \in SalesOrders |-> FALSE]
  /\ completed = [o \in SalesOrders |-> FALSE]
  /\ cancelOrigin = [o \in SalesOrders |-> "none"]
  /\ poState = [p \in PurchaseOrders |-> "ordered"]
  /\ poReceived = [p \in PurchaseOrders |-> 0]
  /\ poClosedShort = [p \in PurchaseOrders |-> FALSE]
  /\ poPaid = [p \in PurchaseOrders |-> 0]
  /\ jobState = [j \in PrintJobs |-> "job_draft"]
  /\ jobReturned = [j \in PrintJobs |-> 0]
  /\ jobDamaged = [j \in PrintJobs |-> 0]

TypeOK ==
  /\ soState \in [SalesOrders -> {"draft", "sale", "cancel"}]
  /\ paymentMode \in [SalesOrders -> {"prepaid", "postpaid", "credit"}]
  /\ depositPaid \in [SalesOrders -> BOOLEAN]
  /\ toolPaid \in [SalesOrders -> BOOLEAN]
  /\ receivable \in [SalesOrders -> Nat]
  /\ liveChildren \in [SalesOrders -> Nat]
  /\ allDelivered \in [SalesOrders -> BOOLEAN]
  /\ completed \in [SalesOrders -> BOOLEAN]
  /\ cancelOrigin \in [SalesOrders -> {"none", "draft", "sale"}]
  /\ poState \in [PurchaseOrders -> {"ordered", "partial_receipt", "received", "cancel"}]
  /\ poReceived \in [PurchaseOrders -> Nat]
  /\ poClosedShort \in [PurchaseOrders -> BOOLEAN]
  /\ poPaid \in [PurchaseOrders -> Nat]
  /\ jobState \in [PrintJobs -> {"job_draft", "sent", "partial", "closed", "cancel"}]
  /\ jobReturned \in [PrintJobs -> Nat]
  /\ jobDamaged \in [PrintJobs -> Nat]

Gate1Ok(o) ==
  paymentMode[o] /= "prepaid" \/ (depositPaid[o] /\ toolPaid[o])

PayDeposit(o) ==
  /\ soState[o] = "draft"
  /\ ~depositPaid[o]
  /\ depositPaid' = [depositPaid EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<soState, paymentMode, toolPaid, receivable, liveChildren, allDelivered, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

PayTool(o) ==
  /\ soState[o] = "draft"
  /\ ~toolPaid[o]
  /\ toolPaid' = [toolPaid EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, receivable, liveChildren, allDelivered, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

ConfirmOrder(o) ==
  /\ soState[o] = "draft"
  /\ Gate1Ok(o)
  /\ soState' = [soState EXCEPT ![o] = "sale"]
  /\ receivable' = [receivable EXCEPT ![o] = OrderAmount]
  /\ UNCHANGED <<paymentMode, depositPaid, toolPaid, liveChildren, allDelivered, completed, cancelOrigin,
                 poState, poReceived, poClosedShort, poPaid, jobState, jobReturned, jobDamaged>>

RecordChild(o) ==
  /\ soState[o] = "sale"
  /\ liveChildren[o] = 0
  /\ ~allDelivered[o]
  /\ liveChildren' = [liveChildren EXCEPT ![o] = 1]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, allDelivered, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

DeliverAll(o) ==
  /\ soState[o] = "sale"
  /\ ~allDelivered[o]
  /\ allDelivered' = [allDelivered EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

CloseChildren(o) ==
  /\ soState[o] = "sale"
  /\ liveChildren[o] = 1
  /\ allDelivered[o]
  /\ liveChildren' = [liveChildren EXCEPT ![o] = 0]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, allDelivered, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

CollectPayment(o) ==
  /\ soState[o] = "sale"
  /\ receivable[o] > 0
  /\ receivable' = [receivable EXCEPT ![o] = 0]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, liveChildren, allDelivered, completed,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

CompleteOrder(o) ==
  /\ soState[o] = "sale"
  /\ allDelivered[o]
  /\ liveChildren[o] = 0
  /\ ~completed[o]
  /\ (paymentMode[o] = "credit" \/ receivable[o] = 0)
  /\ completed' = [completed EXCEPT ![o] = TRUE]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

CancelDraftOrder(o) ==
  /\ soState[o] = "draft"
  /\ receivable[o] = 0
  /\ soState' = [soState EXCEPT ![o] = "cancel"]
  /\ cancelOrigin' = [cancelOrigin EXCEPT ![o] = "draft"]
  /\ UNCHANGED <<paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered, completed,
                 poState, poReceived, poClosedShort, poPaid, jobState, jobReturned, jobDamaged>>

CancelSaleOrder(o) ==
  /\ soState[o] = "sale"
  /\ liveChildren[o] = 0
  /\ ~completed[o]
  /\ soState' = [soState EXCEPT ![o] = "cancel"]
  /\ cancelOrigin' = [cancelOrigin EXCEPT ![o] = "sale"]
  /\ UNCHANGED <<paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered, completed,
                 poState, poReceived, poClosedShort, poPaid, jobState, jobReturned, jobDamaged>>

SOStep(o) ==
  \/ PayDeposit(o)
  \/ PayTool(o)
  \/ ConfirmOrder(o)
  \/ RecordChild(o)
  \/ DeliverAll(o)
  \/ CloseChildren(o)
  \/ CollectPayment(o)
  \/ CompleteOrder(o)
  \/ CancelDraftOrder(o)
  \/ CancelSaleOrder(o)

ReceiveMore(p) ==
  /\ poState[p] \in PurchaseOpen
  /\ poReceived[p] < OrderedQty
  /\ poReceived' = [poReceived EXCEPT ![p] = poReceived[p] + 1]
  /\ poState' = [poState EXCEPT ![p] =
       IF poReceived[p] + 1 = OrderedQty THEN "received" ELSE "partial_receipt"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poClosedShort, poPaid, jobState, jobReturned, jobDamaged>>

CloseShort(p) ==
  /\ poState[p] = "partial_receipt"
  /\ poState' = [poState EXCEPT ![p] = "received"]
  /\ poClosedShort' = [poClosedShort EXCEPT ![p] = TRUE]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poReceived, poPaid, jobState, jobReturned, jobDamaged>>

PayPurchaseOrder(p) ==
  /\ poState[p] \in PurchaseOpen
  /\ poPaid[p] = 0
  /\ poPaid' = [poPaid EXCEPT ![p] = 1]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poState, poReceived, poClosedShort, jobState, jobReturned,
                 jobDamaged>>

CancelPurchaseOrder(p) ==
  /\ poState[p] \in PurchaseOpen
  /\ poReceived[p] = 0
  /\ poPaid[p] = 0
  /\ poState' = [poState EXCEPT ![p] = "cancel"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poReceived, poClosedShort, poPaid, jobState, jobReturned,
                 jobDamaged>>

POStep(p) ==
  \/ ReceiveMore(p)
  \/ CloseShort(p)
  \/ PayPurchaseOrder(p)
  \/ CancelPurchaseOrder(p)

SendJob(j) ==
  /\ jobState[j] = "job_draft"
  /\ jobState' = [jobState EXCEPT ![j] = "sent"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobReturned,
                 jobDamaged>>

RecordReturn(j) ==
  /\ jobState[j] \in PrintOpen
  /\ jobReturned[j] = 0
  /\ jobReturned[j] + jobDamaged[j] < SentQty
  /\ jobReturned' = [jobReturned EXCEPT ![j] = 1]
  /\ jobState' = [jobState EXCEPT ![j] =
       IF jobReturned[j] + jobDamaged[j] + 1 >= SentQty THEN "closed" ELSE "partial"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobDamaged>>

RecordDamage(j) ==
  /\ jobState[j] \in PrintOpen
  /\ jobDamaged[j] = 0
  /\ jobReturned[j] + jobDamaged[j] < SentQty
  /\ jobDamaged' = [jobDamaged EXCEPT ![j] = 1]
  /\ jobState' = [jobState EXCEPT ![j] =
       IF jobReturned[j] + jobDamaged[j] + 1 >= SentQty THEN "closed" ELSE "partial"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobReturned>>

CancelPrintJob(j) ==
  /\ jobState[j] \in PrintOpen
  /\ jobReturned[j] + jobDamaged[j] = 0
  /\ jobState' = [jobState EXCEPT ![j] = "cancel"]
  /\ UNCHANGED <<soState, paymentMode, depositPaid, toolPaid, receivable, liveChildren, allDelivered,
                 completed, cancelOrigin, poState, poReceived, poClosedShort, poPaid, jobReturned,
                 jobDamaged>>

PJStep(j) ==
  \/ SendJob(j)
  \/ RecordReturn(j)
  \/ RecordDamage(j)
  \/ CancelPrintJob(j)

Terminated ==
  /\ \A o \in SalesOrders : soState[o] = "cancel" \/ completed[o]
  /\ \A p \in PurchaseOrders : poState[p] \in PurchaseTerminal
  /\ \A j \in PrintJobs : jobState[j] \in PrintTerminal
  /\ UNCHANGED vars

Next ==
  \/ \E o \in SalesOrders : SOStep(o)
  \/ \E p \in PurchaseOrders : POStep(p)
  \/ \E j \in PrintJobs : PJStep(j)
  \/ Terminated

Fair ==
  /\ \A o \in SalesOrders : WF_vars(SOStep(o))
  /\ \A p \in PurchaseOrders : WF_vars(POStep(p))
  /\ \A j \in PrintJobs : WF_vars(PJStep(j))

Spec == Init /\ [][Next]_vars /\ Fair

Gate1PrepaidInvariant ==
  \A o \in SalesOrders :
    (soState[o] = "sale" /\ paymentMode[o] = "prepaid") => (depositPaid[o] /\ toolPaid[o])

CompletionGate2 ==
  \A o \in SalesOrders :
    completed[o] => (allDelivered[o] /\ liveChildren[o] = 0 /\
      (paymentMode[o] = "credit" \/ receivable[o] = 0))

CloseShortOnlyFromPartialReceipt ==
  \A p \in PurchaseOrders :
    poClosedShort[p] => (poReceived[p] > 0 /\ poReceived[p] < OrderedQty)

NoCancelWithLiveChildrenOrPostedMoney ==
  /\ \A o \in SalesOrders :
       soState[o] = "cancel" => (liveChildren[o] = 0 /\
         (cancelOrigin[o] = "draft" => receivable[o] = 0))
  /\ \A p \in PurchaseOrders :
       poState[p] = "cancel" => (poReceived[p] = 0 /\ poPaid[p] = 0)
  /\ \A j \in PrintJobs :
       jobState[j] = "cancel" => (jobReturned[j] + jobDamaged[j] = 0)

OrderTermination ==
  \A o \in SalesOrders :
    (soState[o] \in {"draft", "sale"} /\ ~completed[o]) ~> (soState[o] = "cancel" \/ completed[o])

PurchaseTermination ==
  \A p \in PurchaseOrders :
    (poState[p] \in PurchaseOpen) ~> (poState[p] \in PurchaseTerminal)

PrintTermination ==
  \A j \in PrintJobs :
    (jobState[j] \in PrintOpen) ~> (jobState[j] \in PrintTerminal)

====
