# SmartCafe UI/UX design notes

> **Figma link:** [SmartCafe — Complete UI Design & Screens (Figma)](https://www.figma.com/design/pEhsDcM5fHys0hvNjjAW2z)
> These notes describe the design that is implemented in `smartcafe-frontend`.

## Design tokens (from `src/index.css`)

| Token | Value | Used for |
| --- | --- | --- |
| cream | `#FAF5ED` | page background |
| ink | `#1E1A17` | text, dark buttons |
| coral | `#F25A3C` | primary buttons, active step |
| brand | `#FFB340` | accents |
| muted | `#7A726A` | secondary text |
| line | `#E8E0D5` | borders |
| live | `#22C55E` | "available / live" dot |
| sand / sky / mint / peach / pink | pastel fills | status chips (pending / preparing / ready / occupied / cancelled) |

Fonts: **Bricolage Grotesque** (headings), **DM Sans** (body). Cards use large radii (`rounded-2xl` / 28px), buttons are pills.
All tappable controls are at least 44 px high for phone use.

## Wireframes

### Order tracking (`/order/:id`)
```
+--------------------------------+
|          Order #12             |
|            Table 4             |
|  (1)-------(2)-------(3)       |
|  Received  Preparing  Ready    |
|   Your barista is on it        |
|  Your items                    |
|  [img] Cappuccino x2   120 EGP |
|  Service 12%            14 EGP |
|  Total                 134 EGP |
|  ( ) Cash  (•) Card  ( ) Wallet|
|  [        Pay 134 EGP        ] |
|  [       Back to menu        ] |
+--------------------------------+
```

### Booking (`/booking`)
```
+-----------------------+  +----------------------+
| Book a table          |  | Your bookings        |
| Name  [____________]  |  | Mona · 2030-06-01    |
| Phone [____________]  |  | 18:00-19:30 · 3 ppl  |
| Date [____] Time[___] |  | [CONFIRMED]          |
| Duration [1.5 hours]  |  | Cancel booking       |
| Party [3]  Table [Any]|  +----------------------+
| [     Book table    ] |
+-----------------------+
```

### Barista dashboard (`/dashboard`)
```
Barista dashboard                    Table QR codes ->
[ 3 Pending ] [ 2 Preparing ] [ 5 Ready ]
( Orders )  ( Tables )
[All][Pending][Preparing][Ready]
+------------------------+ +------------------------+
| #14 · Table 2  PENDING | | #13 · Table 5 PREPARING|
| 10:05 · 80 EGP         | | 10:02 · 60 EGP         |
| [Show items][Start prep]| | [Show items][Mark ready]|
+------------------------+ +------------------------+
```

### QR codes (`/dashboard/qr`)
```
Table QR codes            <- Dashboard  [Print all]
Table number [__] Seats [4] [Add table]
+--------+ +--------+ +--------+
| Table 1| | Table 2| | Table 3|
| [QR]   | | [QR]   | | [QR]   |
| 4 seats| | 2 seats| | 4 seats|
| Download PNG | ...            |
+--------+ +--------+ +--------+
```

### Scanner modal (Scan QR button in the navbar)
```
+-----------------------------+
| Scan your table          X  |
| +-------------------------+ |
| |      camera view        | |
| +-------------------------+ |
| Or paste the table link     |
| [_________________________] |
| [        Open table       ] |
+-----------------------------+
```

## UX decisions

- **Mobile first.** Guests order from their phones, so layouts are one column below 1024 px.
- **Status is never colour-only.** Chips and steps always carry a text label.
- **Forms** show inline errors next to the field (`role="alert"`) and keep what the user typed.
- **Failure is visible.** Loading, empty and error states exist on every page.
