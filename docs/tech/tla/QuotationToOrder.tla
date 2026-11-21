---- MODULE QuotationToOrder ----
EXTENDS Naturals, FiniteSets, TLC

CONSTANTS Quotations, Orders, UnitPrice

None == "none"

OpenStates == {"pending_price", "priced"}
TerminalStates == {"converted", "rejected", "expired", "cancel"}

VARIABLES state, hasPrice, moqMet, price, orderOf, orderOwner, orderTerms

vars == <<state, hasPrice, moqMet, price, orderOf, orderOwner, orderTerms>>

Init ==
  /\ state = [q \in Quotations |-> "pending_price"]
  /\ hasPrice = [q \in Quotations |-> FALSE]
  /\ moqMet = [q \in Quotations |-> TRUE]
  /\ price = [q \in Quotations |-> 0]
  /\ orderOf = [q \in Quotations |-> None]
  /\ orderOwner = [o \in Orders |-> None]
  /\ orderTerms = [o \in Orders |-> 0]

TypeOK ==
  /\ state \in [Quotations -> OpenStates \cup TerminalStates]
  /\ hasPrice \in [Quotations -> BOOLEAN]
  /\ moqMet \in [Quotations -> BOOLEAN]
  /\ price \in [Quotations -> Nat]
  /\ orderOf \in [Quotations -> Orders \cup {None}]
  /\ orderOwner \in [Orders -> Quotations \cup {None}]
  /\ orderTerms \in [Orders -> Nat]

Price(q) ==
  /\ state[q] = "pending_price"
  /\ state' = [state EXCEPT ![q] = "priced"]
  /\ hasPrice' = [hasPrice EXCEPT ![q] = TRUE]
  /\ price' = [price EXCEPT ![q] = UnitPrice]
  /\ UNCHANGED <<moqMet, orderOf, orderOwner, orderTerms>>

MarkBelowMoq(q) ==
  /\ state[q] \in OpenStates
  /\ moqMet[q]
  /\ moqMet' = [moqMet EXCEPT ![q] = FALSE]
  /\ UNCHANGED <<state, hasPrice, price, orderOf, orderOwner, orderTerms>>

Convert(q) ==
  /\ state[q] = "priced"
  /\ hasPrice[q]
  /\ moqMet[q]
  /\ orderOf[q] = None
  /\ \E o \in Orders :
       /\ orderOwner[o] = None
       /\ state' = [state EXCEPT ![q] = "converted"]
       /\ orderOf' = [orderOf EXCEPT ![q] = o]
       /\ orderOwner' = [orderOwner EXCEPT ![o] = q]
       /\ orderTerms' = [orderTerms EXCEPT ![o] = price[q]]
       /\ UNCHANGED <<hasPrice, moqMet, price>>

Reject(q) ==
  /\ state[q] \in OpenStates
  /\ state' = [state EXCEPT ![q] = "rejected"]
  /\ UNCHANGED <<hasPrice, moqMet, price, orderOf, orderOwner, orderTerms>>

Expire(q) ==
  /\ state[q] = "priced"
  /\ state' = [state EXCEPT ![q] = "expired"]
  /\ UNCHANGED <<hasPrice, moqMet, price, orderOf, orderOwner, orderTerms>>

Cancel(q) ==
  /\ state[q] \in OpenStates
  /\ state' = [state EXCEPT ![q] = "cancel"]
  /\ UNCHANGED <<hasPrice, moqMet, price, orderOf, orderOwner, orderTerms>>

Step(q) ==
  \/ Price(q)
  \/ MarkBelowMoq(q)
  \/ Convert(q)
  \/ Reject(q)
  \/ Expire(q)
  \/ Cancel(q)

Terminated ==
  /\ \A q \in Quotations : state[q] \in TerminalStates
  /\ UNCHANGED vars

Next ==
  \/ \E q \in Quotations : Step(q)
  \/ Terminated

Fair == \A q \in Quotations : WF_vars(Step(q))

Spec == Init /\ [][Next]_vars /\ Fair

QuotationNotConvertible ==
  \A q \in Quotations :
    state[q] = "converted" => (hasPrice[q] /\ moqMet[q])

UniqueConvertedOrder ==
  \A q \in Quotations :
    Cardinality({o \in Orders : orderOwner[o] = q}) <= 1

ConvertedQuotationImmutable ==
  \A q \in Quotations :
    (state[q] = "converted" /\ orderOf[q] \in Orders) =>
      price[q] = orderTerms[orderOf[q]]

QuotationTermination ==
  \A q \in Quotations :
    (state[q] \in OpenStates) ~> (state[q] \in TerminalStates)

====
