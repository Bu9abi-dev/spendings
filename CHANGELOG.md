# Changelog

How Spendings has changed, version by version, newest first.

Version numbers follow the app's cache version (`VERSION` in `docs/sw.js`), so the number here is the one a phone is running. A version gets a new entry whenever that number goes up. Versions v4 to v8 reached the live app together through [PR #1](https://github.com/Bu9abi-dev/spendings/pull/1), merged on 7 October 2026. Changes to `apps-script/Code.gs` only reach the sheet after the code is pasted into Apps Script and a new version of the existing deployment is published.

## Timeline

```mermaid
timeline
    title Spendings versions
    section 5 October 2026
        v1 : First release : Google Sheet backend : Apple Pay logging
        v2 : Appearance settings : Softer accent colour
        v3 : Small-phone layout : Quick add : Swipe to delete
    section 7 October 2026
        v4 : Total money on Home : Payday plan : Match with bank
        v5 : Your own accounts : Smoother motion
        v6 : Undo everywhere : Reset sheet : iPhone keypad
        v7 : Safe to spend : Numbers that add up
        v8 : Allowance rules : Undo fixes : Live the same day
        v9 : Online payments : Bank notifications : Logged once per tap
        v10 : Dismiss payday prompts : Back next cycle
    section 8 October 2026
        v11 : Calmer syncing : No red error on a slow connection : Fewer sheet reads
    section 30 October 2026
        v12 : Money rows always add up : Extras tab for new features : Sheet update needed
        v13 : Testing the Shortcut logs nothing : Arabic digits read right : Faster screens
        v14 : Day-by-day and weekly spending : Top places : Categories over six cycles
        v15 : Activity filters : Select and edit many : One undo
        v16 : Category suggestions : File a whole shop at once : Only sure guesses act
        v17 : Monthly report : Save as PDF : Cycle CSV
        v18 : Your own categories : Rename and hide : Sheet keeps the names
        v19 : Category limits : Progress bars : One quiet nudge
        v20 : Subscriptions : New ones flagged : One Home line at a time
        v21 : Changes never lost on a slow connection
        v22 : Buy now, pay later : Payments linked by themselves : Due before payday
        v23 : Savings goals : Net worth : Investments by hand
        v24 : Split a bill : People : Owed to you
        v25 : Setup guide : Sign in with Google (off until set up) : Never overwrites
        v26 : Your week : Allowance pace alert : One pace rule
        v27 : Faster Activity and search : Same numbers
        v28 : Budget line in the Apple Pay notification : Smarter script check
        v29 : VoiceOver : Contrast : Larger Text
        v30 : Arabic and right to left : Match iPhone
        v31 : Tap a place : On-pace estimate : Learns only from you
        v32 : Whole-app check-up fixes
    section 31 October 2026
        v33 : Sign in with Google switched on
        v34 : Anyone can sign in with Google : Paste the script in 3 minutes
        v35 : Plain starting accounts for new users : Your setup unchanged
        v36 : Security check-up : Stricter browser rules
        v37 : Account buttons stay on one line
    section 12 November 2026
        v38 : Only real spending counts : Exclude from my spending : Investing : Sheet update needed
    section 13 November 2026
        v39 : Allowance card shows the real money on ADCB : Per day until payday : Daily target 100
    section 25 December 2026
        v40 : Payday on a weekend moves to Friday : Salary on a weekend moves to Monday : Start new cycle button : Sheet update needed
```

---

## v40: Payday on a weekend, and a "Start new cycle" button
**25 December 2026** · sheet update needed (paste `apps-script/Code.gs` and deploy a new version)

- **When the 27th is a Saturday or Sunday, the cycle starts the Friday before**, because that's when Nafis drops. 27 December 2026 is a Sunday, so the January cycle started on Friday 25 December, and pay and the allowance move planned for the 27th are expected that day. Days to payday count to that Friday too.
- **Other pay on a weekend (the work salary on the 1st) is expected the next working day.** 1 November 2026 was a Sunday, so it was expected Monday 2 November. It doesn't start a cycle.
- **New "Start new cycle today" button** in Settings → Budget, under "Cycle starts on the". It starts the next cycle today, for when pay lands earlier than the app expects (a public holiday, an early transfer). It shows this cycle's dates and when the next one starts. Undo puts it back, and "Use the usual start" goes back to the normal day later. It's saved in the sheet (the `cycleStarts` row of the Extras tab), so every phone agrees.
- Calendar-month cycles (start day 1) don't move for weekends.
- Spending rules are unchanged: entries still count in the cycle of their date, and a top-up before payday still carries into the new cycle.
- **Sheet:** the Ledger's Cycle column and the cycle tabs follow the same rules once the new script is deployed. Until then the sheet still tags by the plain 27th; the app's numbers are already right.

---

## v39: The allowance card shows the real money on your card
**13 November 2026** · no sheet update needed

- **Allowance left is now the money really on ADCB**, the same number as its button under the balance (after any "Checked with bank"). The percent and the liquid fill are that money ÷ your 3,000 allowance, so a top-up can take it past 100%. Under it: "AED X/day for N days · target 100/day".
- **Days left** count only the whole days between today and payday: not today, not payday. 13 Nov → 27 Nov is 13 days. The day before payday counts as 1. On payday itself the count starts again for the next cycle.
- **Safe to spend is now for today**: card money ÷ days left. It is no longer a total for the whole cycle.
- **New pace line** on Home: "On track · X/day available (target 100)" in green, or "Tight · X/day until payday (target 100)" in amber, red when it's under half the target (50). The old "X over pace · Y a day for Z days" is gone.
- **"Runs out around…"** now comes from the card's real money and its last 7 days of your own spending on it (excluded entries, Investing, transfers and bank checks never count). It only shows when that pace empties the card at least a day before payday.
- **Only the allowance card moves these numbers.** Spending on ADIB, transfers, investing, "Exclude from my spending" and bank checks change nothing here, except by changing what ADCB holds. A top-up just raises the card's money, so the per-day amount goes up.
- **Where your money is** shows ADCB as one row with what it really holds and "about X a day for N days until payday".
- **Unchanged:** Insights' spending totals and its allowance pace chart (your own spending only, against the 3,000), and the Apple Pay notification.
- Demo mode: the card now holds a realistic mid-cycle amount (as of its last bank check), so the new card shows a believable picture.

---

## v38: Only your real spending counts
**12 November 2026** · **sheet update needed** (paste `apps-script/Code.gs`, then Deploy → Manage deployments → ✏️ → New version)

- **One rule for "spending", used everywhere.** Spent, the category totals and donut, the daily bars and average, allowance left and "% spent", the pace and run-out date, Safe to spend, category limits, Your week, the monthly report and the Apple Pay reply all count the same thing: your own Spend entries, in the cycle their **date** falls in, minus refunds.
- **Never counted as spending:** moving money between your accounts, "Checked with bank" corrections, income, anything marked **Exclude from my spending**, and the new **Investing** category.
- **New switch: Exclude from my spending.** In the entry editor. For money that passes through you: mom's flight on Tamara, eToro profits you forward, groceries mom paid you back for. It still moves the balance exactly as before; it just never counts in spending, averages, pace, insights or limits. Saved to a new sheet column, "Not my spending" (old rows read as not excluded).
- **New category: Investing** (IBKR, eToro…). Never counts as spending, so a 2,500 deposit doesn't look like you blew 2,500.
- **Top-ups don't raise your allowance any more** unless you switch on **Add to my allowance** on that transfer. By default a top-up from ADIB just refills the ADCB card. A marked top-up made before payday still carries into the new cycle. Saved to a second new sheet column, "Add to allowance".
- **Refunds take spending off.** A refund (sister pays back her Amazon order, a friend's cinema share) now lowers Spent and comes off the category of the shop it came from. It is no longer counted as money in.
- **Pace, the simple way:** daily pace = allowance used ÷ days of the cycle so far (today counts). Run-out date = what's left ÷ that pace. "On track" when that date is after payday.
- **Safe to spend** = allowance left − bills still due on the card before payday (subscriptions it charges, pay-later instalments set to it). Never below 0.
- **Entries dated before the cycle started** (25 or 26 Oct when the cycle starts on the 27th) never count in it, even if the sheet's Cycle column says otherwise.
- Removed: the "spent before you started tracking" guess, which turned a bank correction into spending.
- Demo mode shows all of this: mom's flight and groceries (excluded), an IBKR deposit, a top-up that only refills the card, a refund.
- **Numbers that will look different:** "% spent · X of Y" now reads against 3,000 (not 3,000 + top-ups) and leaves out excluded money, so the % can go up or down; the daily pace and run-out date drop when pass-through money was in them; Safe to spend has upcoming card bills taken off; Spent and category totals drop by excluded money, Investing and refunds; Money in no longer includes refunds.

---

## v37: Tidy account buttons
**31 October 2026** · no sheet update needed

- **Account buttons stay on one line.** In the setup guide (and anywhere else you pick an account), a name like "Account 1" no longer breaks onto two lines. Every button is the same height, each one is as wide as its name, and a row fills the width. On a small iPhone or with many accounts they wrap onto another row instead. The account names under the balance on Home also stay on one line.

---

## v36: Security check-up
**31 October 2026** · sheet update optional

- **A security check of the whole app.** Nobody can read or change your sheet without its own web address *and* its app key, and every person's sheet lives in their own Google account. Nothing about that changed.
- **Stricter browser rules** on the live app: it now refuses to run any code that isn't the app's own (or Google's sign-in), can't be shown inside another website, and never sends your data anywhere except your sheet and Google.
- A few more places now show text from your sheet as plain text only.
- The sheet part (optional): a currency is only ever three letters, so nothing odd can land in that column.
- Nothing about your money changed.

---

## v35: Plain starting accounts
**31 October 2026** · sheet update optional (only matters for brand-new sheets)

- **Someone new starts with Account 1, Account 2 and Cash** instead of ADIB, ADCB and BOTIM. They rename, add or remove them in the setup guide or Settings, and type the word Apple Wallet shows for each card. No bank is assumed, and no bank names appear anywhere in a new sheet.
- A new user also starts with an empty payday plan, no allowance and calendar-month cycles until the setup guide asks (it no longer carries over Nafis, Fuel or the 6,000 salary).
- **Your own setup is unchanged.** Your sheet's Accounts, Settings and Plan tabs always win over these starting values, so ADIB, ADCB, BOTIM, the 3,000 allowance on ADCB, the 27th payday and BOTIM top-ups counting as moves all work exactly as before.
- Card matching for Apple Pay and bank notifications already used each account's own name and Wallet word, so it works for any bank. A new user's card that isn't set up yet goes to Needs review instead of being guessed.
- The demo still shows a sample month with ADIB, ADCB and BOTIM, so it looks like real use. Opening the setup guide from the demo starts from the plain names.
- Help text no longer names your banks ("pick every card you pay with").

---

## v34: Anyone can sign in
**31 October 2026** · no sheet update needed

- **Sign in with Google now works for anyone with a Google account**, not just people on a test list. The app only asks to see the files it makes itself, which Google lets any app do without a review, so there's no "Google hasn't verified this app" screen either.
- Because of that, the guide makes your sheet and then shows you how to **paste its script in** (about 3 minutes): copy the script, open your sheet, paste, deploy, allow, and paste the Web app URL back. You never copy the app key; the sheet hands it to the script.
- The "Turn on the Apps Script API" step is gone. Nobody needs it now.
- Nothing about your money changed: balances, Safe to spend, pace and undo work exactly as before.

---

## v33: Sign in with Google
**31 October 2026** · no sheet update needed

- **Sign in with Google is switched on** in the first-time setup guide. The app now has its own Google client ID, so the guide can make the sheet and its script in your Google account for you instead of sending you through the by-hand steps.
- Nothing else changed: balances, Safe to spend, pace and undo work exactly as before.
- Google can take from a few minutes to a few hours before a new client ID works. If the first sign-in fails, wait and try again. While the Google project is in Testing, only the test users listed there (you) can sign in.

---

## v32: Polish
**30 October 2026** · sheet update optional

- **Polish from a whole-app check-up**:
  - Renaming an account now also updates buy-now-pay-later plans and your people list, so payments and Safe to spend stay right.
  - Account names are always shown as plain text.
  - Adding a 21st account (or person) now says there's a limit of 20 instead of the sheet quietly dropping it.
  - Tabby and Tamara payments are no longer mistaken for a subscription.
  - Net worth rows add up exactly to the total.
  - Insights "By account" and the monthly report now list the same accounts, with an "Everything else" row, and both add up to Spent.
  - The report's "allowance left" matches Home's Safe to spend.
  - A setting you change while the app is syncing is no longer undone by the sync.
  - Refunds export to CSV as real numbers.
- The sheet part (optional): the sheet refuses a 21st account with a clear message instead of dropping it.

---

## v31: Small wins
**30 October 2026** · no sheet update needed

- In Insights, **tap a shop in Top places** to see its payments in Activity for that cycle. A chip shows the filter; tap ✕ to clear it. Bank-style names like "CARREFOUR ABU DHABI AE" now count as the same shop as "Carrefour".
- The Day by day card shows **"On pace for AED X this cycle"**, an estimate from your daily average so far.
- **Smarter suggestions stay honest**: payments filed in one go by "File all" no longer teach the category guesser until you confirm or change them yourself, so one wrong bulk filing can't snowball.

---

## v30: Arabic
**30 October 2026** · no sheet update needed

- **Arabic**: Settings → Language → العربية (or "Match iPhone"). The whole app switches to Arabic and right to left: tabs, sheets, Home lines, charts, the report and the setup guide. Amounts read «120 د.إ», with Western digits like UAE bank apps, and month names are in Arabic.
- Your own names (shops, accounts, your categories) stay as you wrote them. Built-in categories and plan items show in Arabic until you rename them. Your sheet keeps the English names, so nothing changes there.
- Please read Home, Settings and the setup guide in Arabic and say if any wording feels off.

---

## v29: Accessibility
**30 October 2026** · no sheet update needed

- **VoiceOver**: every button has a name, amounts are read as "spent AED 37.50" or "received", and charts, rings and budget bars have a spoken summary. Sheets behave like proper dialogs: the screen behind them is switched off and focus returns where you were.
- **Undo is announced** and stays reachable; Undo messages stay up a little longer (7 seconds) and wait while you're on them.
- **Easier to read**: grey text and the amber and red tones are a touch darker, so they pass contrast checks in light and dark mode.
- **Larger Text**: text now follows your iPhone's text size setting, and nothing scrolls sideways at bigger sizes.
- Reduce Motion now also covers the smaller animations added recently.

---

## v28: Budget line in the Apple Pay notification
**30 October 2026** · sheet update needed

- The sheet part: when you pay with Apple Pay (or a bank alert logs a payment) in a category that has a limit, the notification adds one line, e.g. "Food: AED 412 of 500 this cycle (82%)". Needs the script update.
- The app now asks the sheet's script what it can do, instead of guessing from error messages, so it knows sooner when the script needs updating.

---

## v27: Faster with lots of history
**30 October 2026** · no sheet update needed

- **Faster with lots of history.** With three years of entries, the Activity tab opens about four times faster and search answers each letter about three times faster. Activity draws the newest rows first and adds more as you scroll, and keeps your place when something changes.
- Home and the other screens reuse their sums instead of recounting everything on every redraw. The numbers are exactly the same.

---

## v26: Your week and the pace alert
**30 October 2026** · no sheet update needed

- **Your week**: on Mondays and Tuesdays, Home's line says what you spent last week compared with a usual week. Tap it for the top categories, your biggest payment, and what's coming up this week (subscriptions and buy-now-pay-later payments), with budgets for the cycle.
- **Allowance pace alert**: when your allowance would run out days before payday at the rate you're spending, Home says so, with roughly how much a day and the date. One big purchase alone doesn't set it off, and it starts a week into the cycle. Tap it to see the pace chart; it then stays quiet unless things get worse.
- Home, Insights and the alert now use the same pace rule, so they never disagree.
- Insights has a small **Last week** card.

---

## v25: First-time setup guide
**30 October 2026** · sheet update optional

- **First-time setup guide**: on a new phone the app walks you through your cards and accounts (names, colours, the Apple Wallet card name, which one your pay lands in and which is your allowance card), your allowance, pay-cycle day and salary, then connecting your sheet and the Apple Pay Shortcut. Reopen it any time from Settings → Set up step by step.
- **Sign in with Google** can create the sheet and its script in your own Google account for you. It's switched off until the one-time Google setup in SETUP.md ("Switch on Sign in with Google") is done. Until then the guide shows the by-hand steps and you paste the web app address and key.
- The guide never overwrites a sheet that already has your data. It only fills in a sheet it just made, or one that hasn't been touched yet.
- The sheet part (optional): the script can adopt the app key the guide made, and has a safe "install" step. Existing sheets and the Apple Pay Shortcut work exactly as before.

---

## v24: Money owed and split bills
**30 October 2026** · sheet update optional

- **Split a bill**: open any payment (including Apple Pay ones) and tap "Split with someone". Pick the friend, then Half, Third or your own amount. The payment becomes your share, and their share is noted as money they owe you. Only your share counts as spending, in Insights, budgets and the report.
- **People** (Settings → People): friends you split with or lend to. Lending is a transfer to them; a friend paying for you is a payment "paid by" them.
- Home shows **"Owed to you / You owe"** under "Where your money is". What friends owe isn't counted as your money, and lending from your allowance card comes out of Safe to spend until they pay you back.
- **Settle up** fills in the repayment, back to the account you lent from.
- Editing or deleting one half of a split asks about the other half, so the bill always adds up. Net worth adds what friends owe you.
- The sheet part (optional, with the next script update): a bank alert for a bill you've already split isn't logged twice, and Apple Pay card matching ignores people's names.

---

## v23: Savings goals and net worth
**30 October 2026** · no sheet update needed

- **Savings goals** in Insights: a target, an optional date, and the accounts that hold the money (or an amount you set aside by hand). Each goal shows a ring, what's left to go, and how much to save per pay cycle to make the date.
- Two goals on the same account never count the same dirham twice; the money goes to goals in order and the card says which goals share it.
- **Net worth**: all your money, plus investments you type in (read-only, no broker connection), minus what you still owe on buy now, pay later.
- Renaming an account keeps your goals pointed at it. Manage goals and investments in Settings, or from the cards' "Manage" links.

---

## v22: Buy now, pay later
**30 October 2026** · sheet update optional

- **Buy now, pay later** (Tabby, Tamara, Postpay, card instalment plans): add a plan once and the app shows what's still to pay, the next payment and its date, and what's due before payday. What you still owe never changes your account balances; only payments that actually leave count as spending.
- When the Apple Pay Shortcut logs a Tabby or Tamara payment, the app links it to the right plan by itself and tells you. "Not this payment" undoes a wrong match.
- **Mark paid** checks first whether the payment is already in Activity, so nothing is counted twice.
- Home shows an overdue payment first, and one due within a week, in the same single Home line as budgets and subscriptions.
- The sheet part (optional): payments logged this way don't teach the sheet's merchant memory a wrong category.

---

## v21: Safer syncing
**30 October 2026** · no sheet update needed

- Fixed a rare way a change could get lost on its way to your sheet: if you saved the same setting twice in quick succession on a slow connection, the change queued after it could be dropped. Edits made while a new entry was still uploading could also be lost. Both now always reach the sheet.

---

## v20: Subscriptions
**30 October 2026** · no sheet update needed

- Insights has a **Subscriptions** card: payments that repeat every week, month or year (Netflix, Spotify, the gym…), with what they cost per month in total and when each is next expected.
- A subscription that **started charging this month** is flagged, so a free trial that turned into a payment doesn't slip by. "Not a subscription" hides one that isn't.
- Weekly coffee or grocery runs aren't counted as subscriptions.
- Home shows **one quiet line at a time**: a category over its limit first, then a new subscription, one due in the next 3 days, then a category close to its limit.
- The monthly report shows what subscriptions cost per month.

---

## v19: Category budgets
**30 October 2026** · no sheet update needed

- **Settings → Category limits**: set a monthly limit for any spending category, including your own. Only the categories with a limit are listed; "Add a limit" adds another.
- Insights has a **Category budgets** card: a bar per limit with what's left, turning amber near the limit and red over it.
- Home shows one quiet line when a category passes 80% or goes over this cycle. Tap it to see the details.
- Refunds aren't taken off a limit; they count as money in, the same as everywhere else in the app.
- The monthly report lists your limits too.

---

## v18: Your own categories
**30 October 2026** · sheet update optional

- **Settings → Categories**: add your own categories (Coffee, Car, University…) with an icon, rename any category, or hide ones you don't use. Works for spending and money-in.
- Renaming only changes what the app shows. Your sheet keeps the original name, so old entries, the Apple Pay Shortcut and remembered shops keep working.
- Hidden categories leave the pickers but stay on old entries, in Insights, Activity filters and the monthly report. A category of your own can be deleted while no entry uses it.
- Smart suggestions learn your own categories too, and never suggest a hidden one.
- The sheet part (optional) lets the Shortcut send your own categories, and the sheet's summary tab lists them. Until the new `apps-script/Code.gs` is deployed, a payment sent with a custom category lands in Needs review, as before.

---

## v17: Monthly report
**30 October 2026** · no sheet update needed

- Insights has a **Monthly report** for any pay cycle: money in, spent, refunds and what you kept, where it went by category, your top shops, the allowance, and budgets once you set them. Every list adds up to the totals at the top.
- **Save as PDF** prints the page. From the home-screen app it opens the report in Safari with a hint: Share → Print, then pinch out to save the PDF.
- **Share report** sends the page, and **Export CSV** gives you just that cycle's entries.

---

## v16: Smarter categories
**30 October 2026** · no sheet update needed

- **Needs review suggests a category** for each payment, learned from how you filed the same shop before. Bank-style names like "CARREFOUR ABU DHABI AE" are matched to "Carrefour".
- When the app is sure, one tap files every payment from that shop, and "File N with their suggestions" files all the sure ones at once. When it only has a guess ("Maybe like…"), you pick, so nothing gets filed wrongly behind your back.
- Similar names that are different shops stay apart: Noon and Noon Food, Careem and Careem Food, Uber and Uber Eats.
- The add sheet picks the category for a shop it knows well, and only suggests one when it's unsure.

---

## v15: Activity filters and bulk edit
**30 October 2026** · no sheet update needed

- Activity has **filters**: account, category, a cycle or your own dates, and an amount range. The total of what's showing sits on top, with spending, refunds and money in shown separately.
- **Select** lets you pick several entries and change their category or delete them in one go. Before deleting, it lists what will go. One Undo puts them all back.
- Selecting never includes entries you can't see on screen. If more entries match than the list shows, it says so.

---

## v14: Spending charts
**30 October 2026** · no sheet update needed

- Insights has a **Day by day** chart of the cycle's spending, with a weekly view. Press and slide along it to see any day. Moving money between your accounts is left out, because it isn't spending.
- **Top places** lists where your money went most this cycle and how many payments each got.
- **Categories over six cycles** shows each category's last six cycles side by side, with your usual amount, so you can see what's creeping up.

---

## v13: Cleaner Shortcut tests and faster screens
**30 October 2026** · sheet update needed

- Tapping ▶ on the Apple Pay Shortcut to test it now shows "Connected ✓" and logs nothing. Before, it added an AED 0 entry to Needs review that you had to delete.
- If your iPhone sends amounts in Arabic digits (٤٢٫٥٠), the sheet now reads them as 42.50 instead of 0.
- A real payment whose amount can't be read is still kept in Needs review, so nothing is ever dropped.
- Every screen works out dates faster. With a few thousand entries, Insights opens about three times quicker.
- The sheet part needs the new `apps-script/Code.gs` pasted into Apps Script and a new version of the deployment published. If you haven't done v12's update yet, this one covers both.

---

## v12: Groundwork for new features
**30 October 2026** · sheet update needed

- The rows under "Where your money is" are whole numbers that now always add up to the total shown. Before, each row was rounded on its own and could be a dirham or two off.
- If the allowance card and the main account are set to the same account, Safe to spend is counted once, and it can't be more than that account's free money.
- The sheet gets a new **Extras** tab. Upcoming features like category budgets and savings goals save their settings there, one row each, so the Ledger is never touched.
- Until the new script is in Apps Script, those settings stay on your phone, and Settings says so. They're saved to the sheet straight after the update.
- Behind the scenes: tests that only passed on some dates now pass on any date, and the code is split into smaller files so several features can be built at once.
- The sheet part needs the new `apps-script/Code.gs` pasted into Apps Script and a new version of the deployment published. The Apple Pay and bank Shortcuts don't change.

---

## v11: Calmer syncing
**8 October 2026** · no sheet update needed

- The app now waits up to 45 seconds for the sheet instead of 20, so a slow Apps Script reply no longer counts as a failure.
- A timeout or a dropped connection no longer shows a red error. The badge quietly says how many changes are waiting, and the app tries again when you come back to it, when the phone reconnects, and every 15 seconds until it goes through. Real problems, like a wrong app key, still show as an error.
- The "Syncing" spinner only appears if a sync takes more than 3 seconds, so quick saves don't make the badge flicker.
- After sending your changes, the app skips re-reading the whole sheet if it read it less than 30 seconds ago, and just marks those changes as synced. Saves go through faster and use fewer Apps Script calls.

---

## v10: Dismiss payday prompts
**7 October 2026** · no sheet update needed

- Every payday prompt now has a ✕ to dismiss it: "Salary due", "It landed", "Move now", "Allowance not moved yet" and a responsibility still to pay. Use it when the money already landed, moved or got paid before you started tracking.
- A dismissed prompt stays hidden until the cycle ends, and the row says when it's back ("done, back on 27 Oct"). On the next payday it comes back as usual.
- Dismissing logs nothing and doesn't change any balance. The item just stops counting as still to come, so ADIB's "Still to move" and "Responsibilities" drop.
- Dismissing the allowance move keeps Safe to spend honest: it can't be more than ADCB holds. Whatever of the allowance isn't in ADCB counts as spent before you started tracking, and the allowance card says so.
- The ✕ has a big tap area with a gap between it and "tap when it lands", so a near miss can't log the money twice.
- The toast's Undo brings back only that prompt. "Bring back" on the row and the main undo button work too.
- Dismissals are kept on your phone, not in the sheet.

---

## v9: Online payments from bank notifications
**7 October 2026** · sheet update needed

- Online and in-app payments are logged from your bank app's notification, through a new Shortcuts automation. Setup is in SETUP.md, section 3b.
- Only card payments are logged. Salary, transfers, refunds, ATM withdrawals and OTP messages are ignored.
- Topping up one of your own accounts with a card, like BOTIM from the ADCB card, is logged as a move between accounts, not spending.
- A tap at a card machine sends both an Apple Pay trigger and a bank notification. The sheet sees they're the same payment and logs it once.
- The sheet part needs the new `apps-script/Code.gs` pasted into Apps Script and a new version of the deployment published.

---

## v8: Undo fixes and the allowance rules
**7 October 2026** · sheet update needed

### Allowance rules
- Moving money between accounts counts as reallocating, not spending. Safe to spend no longer drops when money moves on from ADCB.
- "Allowance not moved yet" only shows for the real payday move.
- A refund into ADCB gives the allowance back exactly. Anything beyond what was spent goes to the buffer.
- A top-up from ADIB to ADCB beyond the planned move adds to Safe to spend and doesn't shrink "Move now". If it's unspent at payday, it carries into the new cycle on top of the allowance.
- Leftover allowance stays in ADCB as a buffer, and Safe to spend still resets each cycle.
- The sheet follows the same rules: the Apple Pay "left of your allowance" message, the cycle tabs and the Overview all add refunds back.

### Undo
- Leaving or entering demo mode clears undo, so a demo entry can't end up in the real sheet.
- Undoing an edit puts the entry back exactly, including its price and Needs review flag, and the sheet keeps the old price.
- Editing only the note of a USD entry keeps its price.
- Undoing a payday plan change restores the allowance amount too.

### Fixes
- Changing the cycle start day re-tags the sheet's Cycle column, and the app works out the cycle from the date on every sync.
- "Where your money is" gives archived accounts a row, so the rows always add up to the total.
- Account keys scroll when dragged to the edge, and the Activity filter chips no longer block page scrolling.
- Automatic checks for the maths and undo now run against the app's real code.

---

## v7: Safe to spend and numbers that add up
**7 October 2026**

Changes picked from a review of the app by an advisory council (reports in `council/`).

- Home shows Safe to spend (the ADCB allowance left this cycle) with a pace line: on track, or over pace per day.
- The All tab still leads with total money; Safe to spend sits on the line below it.
- "Where your money is" breaks the total into parts that add up exactly.
- The allowance capsule on All is always a percentage. This fixes a bug where 86% showed as "AED 88".
- Nafis due and "allowance not moved" can be tapped straight from the top of Home.
- The money flow drawing moved to the ADIB view.
- The allowance is set in one place (the payday plan), and the Budget row links there.
- Removing an account also removes payday plan rows that pointed at it, and it can be undone.
- Adding entries is smarter: transfers default to ADIB → ADCB, income to ADIB, a known merchant brings back its card, big amounts need a second tap, an unready Save points at what's missing, and there's an overdraft warning.
- Softer fade under the floating tab bar, a hero number that shrinks to fit, readable account badges and clearer wording.
- Fix: switching to the iPhone keyboard could take focus away from a field.

---

## v6: Undo everywhere, reset and an iPhone keypad
**7 October 2026** · sheet update needed

- Every account view has a liquid "left this cycle" capsule. On All it's a percentage of what you had this cycle.
- Undo for every change: a round Undo button by the title, Undo in every message at the bottom, and Cmd/Ctrl+Z.
- Settings → Reset sheet, confirmed by pressing and holding. The sheet keeps a hidden backup of the Ledger first.
- The amount keypad was rebuilt to look and feel like the iPhone keyboard, in light and dark.
- Keyboard friendly: switch to the iPhone keyboard, Return moves amount → place → note → save, sheets stay above the keyboard, and there are shortcuts (N, 1 to 4, arrows, /).

---

## v5: Your own accounts and smoother motion
**7 October 2026** · sheet update needed

- Add, rename, recolour or remove accounts, and set each one's Apple Wallet name. A rename carries through every past entry, the plan and settings. Removing an account first asks where its remaining money should go.
- The sheet has a new Accounts tab, and Apple Pay card matching uses it.
- A "+" key on Home adds an account, and the keys row scrolls when there are many.
- Digits roll like an odometer, the account pill follows your finger while dragging, new entries slide into lists, and payday ticks spring in.
- The large title hands over smoothly to the glass bar as you scroll.

---

## v4: Spendings v2, total money and the payday plan
**7 October 2026** · sheet update needed

A redesign of Home around all your money.

- Home leads with all your money as one number, over a bar whose segments are the real account balances. Tap or drag along it to focus one account.
- ADIB view splits into responsibilities, money still to move and emergency money. ADCB view keeps the allowance capsule.
- Payday plan (Salary, Nafis, the allowance move and responsibilities) with one-tap "It landed" and "Move now". The sheet gets a Plan tab.
- Match with bank: type what the bank app shows and the app books the difference as an Adjustment, so balances never drift.
- A to-scale drawing of how ADIB's money moved this cycle.
- Dirham sign and more realistic demo data.
- Apple Pay messages show the account balance once that account has been matched with the bank.

---

## v3: Polish for small phones
**5 October 2026**

- The add sheet fits iPhone SE and mini, with categories staying above the keypad.
- Large amounts scale down to fit.
- Quick add row for frequent purchases, and "Log this again" when editing an entry.
- Swipe left on an entry to delete it, with undo.
- Softer status colours and clearer fields in dark mode.
- Fix: a crash when an entry arrived without a date.

---

## v2: Appearance settings
**5 October 2026**

- A softer default accent colour (muted slate blue) that's gentler on black.
- Settings → Appearance: Automatic, Light or Dark theme, 8 accent colours, and a colour per card. Every option is contrast-checked in both themes.

---

## v1: First release
**5 October 2026** · first sheet setup

- An iPhone web app in Apple's design language: Liquid Glass bars, a liquid allowance capsule, spring motion, and Home, Activity, Insights and Settings tabs.
- Add and edit entries with a keypad, a Needs review inbox, offline queue that syncs later, optional Face ID lock, CSV export and demo data.
- Google Sheet backend: Ledger, Overview, a tab per pay cycle (27th to 26th) with charts, Settings and Merchants.
- Apple Pay logging from an iOS Shortcut, with card mapping, USD conversion at the 3.6725 peg, duplicate protection and merchant memory.
- Hosted on Vercel, with setup steps in [SETUP.md](SETUP.md).

Before v1, the plan was reviewed by an advisory council (`council/`).
