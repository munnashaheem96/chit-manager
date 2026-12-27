import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute and render total page count
    along with running header and footer.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        
        # Header (Top)
        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(colors.HexColor("#4338CA"))
        self.drawString(36, 810, "KL2 KURI MANAGER")
        self.setFont("Helvetica", 7.5)
        self.setFillColor(colors.HexColor("#64748B"))
        self.drawRightString(559, 810, "Complete Technical Specification & A-to-Z Innovation Blueprint")
        
        # Header Rule
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(36, 803, 559, 803)
        
        # Footer (Bottom)
        self.line(36, 38, 559, 38)
        self.setFont("Helvetica", 7.5)
        self.setFillColor(colors.HexColor("#94A3B8"))
        self.drawString(36, 26, "KL2 Chit Fund Operating System — Architecture, Mathematical Logic & Roadmap")
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(559, 26, page_str)
        
        self.restoreState()


def create_callout_box(title, text, bg_hex="#F8FAFC", border_hex="#6366F1", text_color="#1E293B"):
    style_title = ParagraphStyle(
        'CalloutTitle',
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor(border_hex)
    )
    style_body = ParagraphStyle(
        'CalloutBody',
        fontName='Helvetica',
        fontSize=8,
        leading=11.5,
        textColor=colors.HexColor(text_color)
    )
    
    content = [
        Paragraph(f"<b>{title}</b>", style_title),
        Spacer(1, 2),
        Paragraph(text, style_body)
    ]
    
    table = Table([[content]], colWidths=[523])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor(bg_hex)),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor(border_hex)),
        ('PADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 9),
        ('RIGHTPADDING', (0,0), (-1,-1), 9),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    return table


def build_pdf(filename="KL2_Kuri_App_Complete_Details_and_Ideas.pdf"):
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=42,
        bottomMargin=46
    )

    styles = getSampleStyleSheet()
    
    # Custom Palette
    C_PRIMARY = colors.HexColor("#312E81")    # Deep Indigo
    C_SECONDARY = colors.HexColor("#4338CA")  # Indigo
    C_ACCENT = colors.HexColor("#0F766E")     # Dark Teal
    C_TEXT = colors.HexColor("#1E293B")       # Dark Slate
    C_MUTED = colors.HexColor("#64748B")      # Slate
    C_BG_LIGHT = colors.HexColor("#F8FAFC")   # Light Slate
    
    # Typography Styles
    title_style = ParagraphStyle(
        'CoverTitle',
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=C_PRIMARY,
        alignment=TA_CENTER
    )
    
    subtitle_style = ParagraphStyle(
        'CoverSubtitle',
        fontName='Helvetica',
        fontSize=10,
        leading=13,
        textColor=C_MUTED,
        alignment=TA_CENTER
    )
    
    meta_style = ParagraphStyle(
        'CoverMeta',
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=C_SECONDARY,
        alignment=TA_CENTER
    )
    
    h1_style = ParagraphStyle(
        'Heading1_Custom',
        fontName='Helvetica-Bold',
        fontSize=12.5,
        leading=16,
        textColor=C_PRIMARY,
        spaceBefore=8,
        spaceAfter=4,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2_Custom',
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=13,
        textColor=C_SECONDARY,
        spaceBefore=6,
        spaceAfter=2,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Custom',
        fontName='Helvetica',
        fontSize=8,
        leading=11.5,
        textColor=C_TEXT,
        spaceBefore=2,
        spaceAfter=3
    )

    bullet_style = ParagraphStyle(
        'Bullet_Custom',
        fontName='Helvetica',
        fontSize=7.8,
        leading=11,
        textColor=C_TEXT,
        leftIndent=12,
        firstLineIndent=-8,
        spaceBefore=1.5,
        spaceAfter=1.5
    )

    table_header_style = ParagraphStyle(
        'TableHeader',
        fontName='Helvetica-Bold',
        fontSize=7.8,
        leading=10,
        textColor=colors.white,
        alignment=TA_CENTER
    )

    table_cell_style = ParagraphStyle(
        'TableCell',
        fontName='Helvetica',
        fontSize=7.3,
        leading=9.5,
        textColor=C_TEXT,
        alignment=TA_LEFT
    )

    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        fontName='Helvetica-Bold',
        fontSize=7.3,
        leading=9.5,
        textColor=C_TEXT,
        alignment=TA_LEFT
    )

    table_cell_center = ParagraphStyle(
        'TableCellCenter',
        fontName='Helvetica',
        fontSize=7.3,
        leading=9.5,
        textColor=C_TEXT,
        alignment=TA_CENTER
    )

    table_cell_right = ParagraphStyle(
        'TableCellRight',
        fontName='Helvetica',
        fontSize=7.3,
        leading=9.5,
        textColor=C_TEXT,
        alignment=TA_RIGHT
    )

    story = []

    # =========================================================================
    # PAGE 1: EXECUTIVE VISION, FINANCIAL METRICS & 2-2-3 SCHEDULE
    # =========================================================================
    story.append(Paragraph("KL2 KURI MANAGER", title_style))
    story.append(Spacer(1, 2))
    story.append(Paragraph("Complete Technical Blueprint, Operational Specification & A-to-Z Innovation Masterplan", subtitle_style))
    story.append(Spacer(1, 3))
    story.append(Paragraph("System Architecture | Financial Equilibrium Mechanics | Core Engine Pillars | Future Roadmap (A to Z)", meta_style))
    story.append(Spacer(1, 6))
    story.append(HRFlowable(width="100%", thickness=1.5, color=C_SECONDARY, spaceBefore=0, spaceAfter=8))

    # Executive Overview Callout
    exec_text = (
        "<b>KL2 Kuri Manager</b> is a cloud-native financial ledger and lottery orchestration platform designed for "
        "community rotating savings and credit associations (ROSCA / Kuri / Chit Funds). It transforms spreadsheet-based "
        "manual bookkeeping into a synchronized, transparent, and auditable web ecosystem. Featuring the mathematically "
        "balanced <b>2-2-3 Quarterly Lot Drawing Schedule</b>, interactive matrix board, instant waterfall collection allocation, "
        "verifiable random winner draws, and automated statement generation, it delivers end-to-end financial governance."
    )
    story.append(create_callout_box("EXECUTIVE SYSTEM SUMMARY", exec_text, bg_hex="#EEF2FF", border_hex="#4F46E5", text_color="#1E1B4B"))
    story.append(Spacer(1, 6))

    story.append(Paragraph("1. Core Financial Constants & System Parameters", h1_style))
    
    kpi_data = [
        [Paragraph("<b>Parameter</b>", table_header_style), Paragraph("<b>Value</b>", table_header_style), Paragraph("<b>Operational Definition & Financial Scope</b>", table_header_style)],
        [Paragraph("<b>Total Active Members</b>", table_cell_bold), Paragraph("28 Members", table_cell_center), Paragraph("Strictly bounded membership list (SL #1 to #28). Each member holds 1 active share.", table_cell_style)],
        [Paragraph("<b>Monthly Contribution</b>", table_cell_bold), Paragraph("Rs. 500 / member", table_cell_center), Paragraph("Fixed installment due on or before the 10th of each calendar month.", table_cell_style)],
        [Paragraph("<b>Monthly Target Pool</b>", table_cell_bold), Paragraph("Rs. 14,000 / month", table_cell_center), Paragraph("Total monthly collection pool collected across all 28 members (28 × Rs. 500).", table_cell_style)],
        [Paragraph("<b>Annual Fund Turnover</b>", table_cell_bold), Paragraph("Rs. 168,000", table_cell_center), Paragraph("Total cumulative fund volume handled across 12 calendar months (Rs. 14,000 × 12).", table_cell_style)],
        [Paragraph("<b>Total Lots Awarded</b>", table_cell_bold), Paragraph("28 Total Lots", table_cell_center), Paragraph("Every member is guaranteed exactly 1 winning lot draw during the 1-year cycle.", table_cell_style)],
        [Paragraph("<b>Individual Prize Payout</b>", table_cell_bold), Paragraph("Rs. 6,000 / winner", table_cell_center), Paragraph("Lump-sum prize disbursed to each drawn winner with zero deductions.", table_cell_style)],
        [Paragraph("<b>Total Disbursed Payouts</b>", table_cell_bold), Paragraph("Rs. 168,000", table_cell_center), Paragraph("28 winners × Rs. 6,000 = Rs. 168,000 (100% Zero-Deficit Mutual Credit Equilibrium).", table_cell_style)],
    ]
    
    t_kpi = Table(kpi_data, colWidths=[120, 85, 318])
    t_kpi.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 2.5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.5),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_kpi)
    story.append(Spacer(1, 6))

    story.append(Paragraph("2. The 2-2-3 Repeating Draw Schedule & Cashflow Roll-Forward", h1_style))
    story.append(Paragraph(
        "To distribute 28 lots across 12 months without fractional draws (28 / 12 = 2.333), the fund uses an elegant "
        "<b>Quarterly Repeating Schedule (2 - 2 - 3)</b>. Months 1 and 2 generate Rs. 2,000 surpluses each, creating a "
        "Rs. 4,000 reserve that funds the 3rd lot in Month 3. The carried balance resets to <b>Rs. 0 at the end of every quarter</b>.",
        body_style
    ))
    
    schedule_data = [
        [
            Paragraph("<b>Month</b>", table_header_style),
            Paragraph("<b>Lots</b>", table_header_style),
            Paragraph("<b>Collection</b>", table_header_style),
            Paragraph("<b>Bal. Before</b>", table_header_style),
            Paragraph("<b>Lot Payout</b>", table_header_style),
            Paragraph("<b>Bal. After</b>", table_header_style),
            Paragraph("<b>Quarterly Phase & Milestone</b>", table_header_style)
        ],
        [Paragraph("January", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 2,000</b>", table_cell_right), Paragraph("Q1 — Phase 1 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("February", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 16,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 4,000</b>", table_cell_right), Paragraph("Q1 — Phase 2 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("March", table_cell_bold), Paragraph("3", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("<b>Rs. 0</b> (Reset)", table_cell_right), Paragraph("Q1 Reset Point (3 Winners Drawn)", table_cell_style)],
        [Paragraph("April", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 2,000</b>", table_cell_right), Paragraph("Q2 — Phase 1 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("May", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 16,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 4,000</b>", table_cell_right), Paragraph("Q2 — Phase 2 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("June", table_cell_bold), Paragraph("3", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("<b>Rs. 0</b> (Reset)", table_cell_right), Paragraph("Q2 Reset Point (3 Winners Drawn)", table_cell_style)],
        [Paragraph("July", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 2,000</b>", table_cell_right), Paragraph("Q3 — Phase 1 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("August", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 16,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 4,000</b>", table_cell_right), Paragraph("Q3 — Phase 2 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("September", table_cell_bold), Paragraph("3", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("<b>Rs. 0</b> (Reset)", table_cell_right), Paragraph("Q3 Reset Point (3 Winners Drawn)", table_cell_style)],
        [Paragraph("October", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 2,000</b>", table_cell_right), Paragraph("Q4 — Phase 1 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("November", table_cell_bold), Paragraph("2", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 16,000", table_cell_right), Paragraph("Rs. 12,000", table_cell_right), Paragraph("<b>+Rs. 4,000</b>", table_cell_right), Paragraph("Q4 — Phase 2 (2 Winners Drawn)", table_cell_style)],
        [Paragraph("December", table_cell_bold), Paragraph("3", table_cell_center), Paragraph("Rs. 14,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("Rs. 18,000", table_cell_right), Paragraph("<b>Rs. 0</b> (Final)", table_cell_right), Paragraph("Q4 Final Settlement (3 Winners)", table_cell_style)],
        [
            Paragraph("<b>TOTALS</b>", table_cell_bold),
            Paragraph("<b>28</b>", table_cell_center),
            Paragraph("<b>Rs. 168,000</b>", table_cell_right),
            Paragraph("<b>—</b>", table_cell_center),
            Paragraph("<b>Rs. 168,000</b>", table_cell_right),
            Paragraph("<b>Rs. 0 Final</b>", table_cell_right),
            Paragraph("<b>100% Perfect Financial Balance</b>", table_cell_style)
        ]
    ]

    t_sched = Table(schedule_data, colWidths=[55, 30, 65, 65, 65, 75, 168])
    t_sched.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-2), [colors.white, C_BG_LIGHT]),
        ('BACKGROUND', (0,-1), (-1,-1), colors.HexColor("#E0E7FF")),
        ('TOPPADDING', (0,0), (-1,-1), 2),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_sched)

    # =========================================================================
    # PAGE 2: SYSTEM ARCHITECTURE & MODULES 1, 2, 3
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("3. System Architecture & Technical Stack", h1_style))
    story.append(Paragraph(
        "The application is engineered as a lightweight Single Page Application (SPA) leveraging ES6 modules, "
        "Google Firebase Firestore real-time synchronization, and client-side rendering engines.",
        body_style
    ))
    
    arch_data = [
        [Paragraph("<b>Layer</b>", table_header_style), Paragraph("<b>Technology</b>", table_header_style), Paragraph("<b>Architectural Responsibility</b>", table_header_style)],
        [
            Paragraph("<b>Frontend</b>", table_cell_bold),
            Paragraph("Vanilla ES6+ Modules<br/>HTML5 Semantic SPA", table_cell_style),
            Paragraph("Zero bundle overhead, instant DOM manipulation, structured modularity across 10 specialized JavaScript controllers (<code>board.js</code>, <code>lots.js</code>, <code>payments.js</code>, etc.).", table_cell_style)
        ],
        [
            Paragraph("<b>Design System</b>", table_cell_bold),
            Paragraph("Custom Vanilla CSS3", table_cell_style),
            Paragraph("Custom design tokens, glassmorphism, responsive CSS Grid / Flexbox, dynamic Dark/Light theme switcher with local storage persistence, mobile drawer overlay.", table_cell_style)
        ],
        [
            Paragraph("<b>Cloud Database</b>", table_cell_bold),
            Paragraph("Google Firebase Firestore", table_cell_style),
            Paragraph("NoSQL real-time document database with active collection listeners (<code>onSnapshot</code>) delivering multi-device synchronization with zero refresh required.", table_cell_style)
        ],
        [
            Paragraph("<b>Authentication</b>", table_cell_bold),
            Paragraph("Firebase Auth (Email + Anon)", table_cell_style),
            Paragraph("Dual-mode access: Full Read/Write Admin Mode vs Read-Only Anonymous Guest Mode for community members and auditors.", table_cell_style)
        ],
        [
            Paragraph("<b>Analytics & Charting</b>", table_cell_bold),
            Paragraph("Chart.js 4.x", table_cell_style),
            Paragraph("High-performance interactive financial charts (Monthly Collections vs Target, Month Progress Gauge, Dues Bar Chart, Fund Carry-over Area Chart).", table_cell_style)
        ],
        [
            Paragraph("<b>Export & Reporting</b>", table_cell_bold),
            Paragraph("SheetJS + jsPDF + AutoTable + html2canvas", table_cell_style),
            Paragraph("Client-side compilation of PDF statements, XLSX workbooks, structured CSV dumps, and instant WhatsApp image snapshots.", table_cell_style)
        ],
        [
            Paragraph("<b>Physics & Animation</b>", table_cell_bold),
            Paragraph("HTML5 Canvas Engine", table_cell_style),
            Paragraph("Custom-built 60 FPS Wheel of Fortune simulation with deceleration physics, collision detection, and celebratory confetti overlay.", table_cell_style)
        ]
    ]

    t_arch = Table(arch_data, colWidths=[85, 125, 313])
    t_arch.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_arch)
    story.append(Spacer(1, 8))

    story.append(Paragraph("4. Core Functional Modules (Part I)", h1_style))
    
    # Module 1
    story.append(Paragraph("Module 1: Excel Kuri Board (Interactive Matrix Ledger)", h2_style))
    story.append(Paragraph(
        "• <b>Full 28 × 12 Matrix:</b> Renders all 28 members across all 12 calendar months with exact payment records.<br/>"
        "• <b>Inline Cell Editing:</b> Clicking any grid cell enables an input field; pressing Enter or Tab persists the value to Firestore and recalculates totals across all rows.<br/>"
        "• <b>Status Color Coding:</b> Green (Rs. 500+ Fully Paid), Yellow (Rs. 1–499 Partial Payment), Red (Rs. 0 Due in past/current month), Blue (Advance payment for future months).<br/>"
        "• <b>Winner Badges & Highlight:</b> Automatically identifies members who have received lot prizes with a Trophy badge and gold row highlight.<br/>"
        "• <b>Search & Defaulter Filter:</b> Live text search by member name + 'Filter Pending Members' toggle to instantly isolate overdue accounts.<br/>"
        "• <b>Instant WhatsApp Snapshot:</b> Uses <code>html2canvas</code> to capture the matrix into a high-res PNG image for sharing in community groups.<br/>"
        "• <b>Dynamic Footer Rows:</b> Calculates Total Collections, Outstanding Dues, Balance Before Draw, Lot Payouts, and Balance Carried Forward for every month.",
        bullet_style
    ))
    story.append(Spacer(1, 4))

    # Module 2
    story.append(Paragraph("Module 2: Quick Collection Entry (Rapid Cashier Mode)", h2_style))
    story.append(Paragraph(
        "• <b>Smart Waterfall Allocation Engine:</b> When an amount is entered (e.g. Rs. 1,500), the algorithm searches for the member's oldest unpaid month and credits Rs. 500 sequentially until the full payment is absorbed.<br/>"
        "• <b>Keyboard-First Workflow:</b> Input amount $\\rightarrow$ Press Enter $\\rightarrow$ Payment logged in Firestore $\\rightarrow$ Focus automatically advances to next member input.<br/>"
        "• <b>Transaction Logging:</b> Creates immutable audit records in the <code>payments</code> Firestore collection with timestamps.",
        bullet_style
    ))
    story.append(Spacer(1, 4))

    # Module 3
    story.append(Paragraph("Module 3: Member Profiles & Statement Generator", h2_style))
    story.append(Paragraph(
        "• <b>Individual Member Dossier:</b> Total Paid, Outstanding Due, Advance Balance, Account Status (Active/Inactive), and Lot Status (Month Won, Date, Prize Amount).<br/>"
        "• <b>Chronological Payment Logs:</b> Timestamped audit table showing every payment transaction, date, and receipt note.<br/>"
        "• <b>12-Month Badge Grid:</b> Visual pill representation of each calendar month's payment status.<br/>"
        "• <b>1-Click PDF Statement & CSV Export:</b> Generates branded, printable account statements for individual members.",
        bullet_style
    ))

    # =========================================================================
    # PAGE 3: MODULES 4, 5, 6, 7 (LOTS, DASHBOARD, REPORTS, ADMIN)
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("4. Core Functional Modules (Part II)", h1_style))
    
    # Module 4
    story.append(Paragraph("Module 4: Lot Management & HTML5 Wheel of Fortune", h2_style))
    story.append(Paragraph(
        "• <b>Progress Tracking Dashboard:</b> Visual progress card displaying completed draws vs total schedule (e.g. 11/28 completed, 39.29%).<br/>"
        "• <b>Automated Eligibility Filtering:</b> Strictly restricts draw candidate selection to members who have <i>not</i> won previously and have <i>zero outstanding dues</i>.<br/>"
        "• <b>Interactive Spin Wheel Canvas:</b> Custom HTML5 canvas wheel with dynamic slice generation, physics deceleration, pointer collision sound, and celebratory confetti modal.<br/>"
        "• <b>Multi-Winner Support:</b> Seamlessly records 2 or 3 winners per month in accordance with the 2-2-3 schedule.<br/>"
        "• <b>Admin Override Checkbox:</b> Allows administrators to bypass eligibility constraints for exceptional community-approved circumstances.<br/>"
        "• <b>Automatic Balance Rebalancing:</b> Automatically recomputes carry-over fund balance before and after prize disbursement.",
        bullet_style
    ))
    story.append(Spacer(1, 4))

    # Module 5
    story.append(Paragraph("Module 5: Analytics & Financial Dashboard", h2_style))
    story.append(Paragraph(
        "• <b>6 Executive KPI Stat Cards:</b> Total Members (28), Monthly Target (Rs. 14,000), Current Collection, Total Outstanding Dues, Fund Running Balance, Lot Progress.<br/>"
        "• <b>4 Interactive Chart.js Visualizations:</b><br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;1. <i>Monthly Collections vs Target:</i> Grouped Bar chart across all 12 calendar months.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;2. <i>Current Month Target vs Actual:</i> Semi-doughnut Gauge chart showing real-time monthly collection pacing.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;3. <i>Top Members with Outstanding Dues:</i> Horizontal Bar chart isolating delinquent accounts.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;4. <i>Fund Balance Carry-Over Curve:</i> Smooth Area chart illustrating the quarterly 2-2-3 rhythm and zero-balance resets.",
        bullet_style
    ))
    story.append(Spacer(1, 4))

    # Module 6
    story.append(Paragraph("Module 6: Comprehensive Reports Center", h2_style))
    story.append(Paragraph(
        "• <b>5 Pre-Configured Audit Reports:</b><br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;1. <i>Due Report:</i> Complete list of all members with outstanding arrears.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;2. <i>Monthly Collection Report:</i> Detailed month-by-month cashflow breakdown.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;3. <i>Lot Drawing History:</i> All winners, draw dates, prize amounts, and balance trails.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;4. <i>Eligible Members Roster:</i> Pool of qualified candidates for upcoming draws.<br/>"
        "&nbsp;&nbsp;&nbsp;&nbsp;5. <i>Annual Financial Summary:</i> Full year-end balance sheet and audit trail.<br/>"
        "• <b>Multi-Format Export:</b> Direct 1-click export to PDF (via jsPDF-AutoTable) and CSV/XLSX for spreadsheet integration.",
        bullet_style
    ))
    story.append(Spacer(1, 4))

    # Module 7
    story.append(Paragraph("Module 7: Database Management, Disaster Recovery & Security", h2_style))
    story.append(Paragraph(
        "• <b>Full JSON Backup & Restore:</b> Instant export of entire Firestore database into a single JSON schema; full restore with schema validation.<br/>"
        "• <b>Reset & Re-seed Engine:</b> 1-click initialization with original seed data and 11 historical winners.<br/>"
        "• <b>Global Keyboard Shortcuts:</b> Fast navigation (Alt+B: Board, Alt+Q: Quick Entry, Alt+M: Members, Alt+L: Lots, Alt+D: Dashboard, Alt+R: Reports, Alt+T: Theme).<br/>"
        "• <b>Dual-Role Security:</b> Admin mode (Email/Password) and Guest mode (Read-only anonymous token).",
        bullet_style
    ))

    # =========================================================================
    # PAGE 4: A TO Z INNOVATION BLUEPRINT (A TO M)
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("5. Complete A to Z Innovation Blueprint (Part I: A – M)", h1_style))
    story.append(Paragraph(
        "An exhaustive alphabetical masterplan detailing futuristic capabilities, advanced fintech integrations, "
        "and architectural enhancements to evolve KL2 Kuri into an enterprise-grade cooperative finance ecosystem.",
        body_style
    ))

    atoz_p1 = [
        ("A", "Automated WhatsApp & SMS Reminders", "Integrate Twilio / WhatsApp Cloud API to automatically send personalized collection reminder messages on the 1st and 10th of every month, including 1-click payment links and instant digital receipt PDFs upon payment confirmation."),
        ("B", "Biometric & E-Signature Verification", "Introduce digital signature capture (Aadhaar e-Sign / canvas pad) and biometric verification for lot winners to digitally sign disbursement receipts, guarantor undertakings, and legal payout acknowledgments."),
        ("C", "Chit Auction & Reverse-Bidding Engine", "Support traditional bidding kuri models where members bid discount amounts (reverse auction). The lowest bidder takes the pot, and the discount dividend is distributed equally among all non-prized members."),
        ("D", "Dynamic UPI QR Code Payment Gateway", "Generate dynamic, member-specific UPI QR codes (via Razorpay / Cashfree / PhonePe API) with embedded member ID and amount. Payments trigger real-time webhooks that automatically credit the ledger with zero manual entry."),
        ("E", "Enhanced Multi-Kuri & Multi-Tenant", "Expand the architecture to support multiple concurrent kuris (e.g., Rs. 500/mo Daily Kuri, Rs. 1,000/mo Gold Kuri, 2-Year Kuri) managed under a single administrator organization with consolidated analytics."),
        ("F", "Fraud Detection & Predictive Defaults", "Deploy an ML risk-scoring model that analyzes historical payment velocity, delays, and installment regularity to flag members at risk of defaulting before awarding them lot payouts."),
        ("G", "Gamified Member Self-Service PWA", "Build a dedicated Progressive Web App for members allowing them to log in with mobile OTP, view their passbook, check eligibility rank, track lottery odds, and receive real-time push alerts."),
        ("H", "Hybrid Offline-First Sync Architecture", "Implement an IndexedDB local cache combined with Service Workers and Background Sync API to enable offline collection entries in low-connectivity rural environments that sync automatically when online."),
        ("I", "Interest & Configurable Late Fee Engine", "Allow configurable grace periods and automated late fee calculation (e.g. Rs. 10/day after the 15th) to incentivize on-time payments, with penalty fees diverted to a community reserve fund."),
        ("J", "Joint / Fractional Ticket Membership", "Support shared ticket ownership where two or more individuals split a single ticket (e.g. 50-50 share of Rs. 500 = Rs. 250 each), maintaining individual sub-ledgers and dual payout disbursement splits."),
        ("K", "KYC & Encrypted Document Vault", "Secure cloud storage (Firebase Storage / AWS S3 with AES-256 encryption) for member identity verification (Aadhaar, PAN, Passport, Photo) and legally binding guarantor agreements."),
        ("L", "Live Streaming Lot Draw Room", "Integrate WebRTC live video streaming + synchronized 3D lottery drum simulation inside the app, allowing all remote and diaspora members to witness draw nights live with verifiable fairness."),
        ("M", "Multilingual Localization (i18n)", "Full UI translation and number formatting into regional languages including Malayalam, Tamil, Hindi, Arabic, and English.")
    ]

    t_atoz_p1_data = [
        [Paragraph("<b>Code</b>", table_header_style), Paragraph("<b>Innovation Feature</b>", table_header_style), Paragraph("<b>Technical Architecture & Functional Specification</b>", table_header_style)]
    ]

    for code, title, desc in atoz_p1:
        t_atoz_p1_data.append([
            Paragraph(f"<b>{code}</b>", table_cell_bold),
            Paragraph(f"<b>{title}</b>", table_cell_bold),
            Paragraph(desc, table_cell_style)
        ])

    t_atoz_p1 = Table(t_atoz_p1_data, colWidths=[34, 138, 351])
    t_atoz_p1.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 2.2),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.2),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_atoz_p1)

    # =========================================================================
    # PAGE 5: A TO Z INNOVATION BLUEPRINT (N TO Z)
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("5. Complete A to Z Innovation Blueprint (Part II: N – Z)", h1_style))
    story.append(Paragraph(
        "Continuing the alphabetical masterplan detailing futuristic capabilities, advanced fintech integrations, "
        "and architectural enhancements for the KL2 Kuri platform.",
        body_style
    ))

    atoz_p2 = [
        ("N", "Notification Hub & Activity Audit Feed", "Real-time activity log tracking every ledger edit, payment allocation, lot draw, and backup event with timestamps, user IP, and rollback capabilities."),
        ("O", "Open Banking & Recurring e-Mandate", "Integrate NPCI e-Mandate / NACH automated recurring bank debit to automatically deduct Rs. 500 from members' bank accounts on the 5th of each month, achieving 100% collection compliance."),
        ("P", "Predictive Cashflow & Liquidity Forecaster", "Interactive scenario modeling simulator that forecasts cash reserves, stress-tests potential default scenarios, and suggests required reserve fund buffers."),
        ("Q", "QR-Code Member Passbooks & NFC Cards", "Generate printable physical plastic ID cards with QR/NFC chips for members, enabling instant scan-and-pay cashier workflows during physical community meetings."),
        ("R", "Role-Based Access Control (RBAC)", "Granular user permission matrix: Super Admin (all rights), Treasurer/Cashier (entry only), Auditor (read-only financial logs), and Member (own profile only)."),
        ("S", "Smart Contract / Blockchain Anchoring", "Cryptographically hash monthly ledger balances and anchor the Merkle root to a public blockchain (Polygon / Ethereum) to provide immutable proof against retroactive ledger tampering."),
        ("T", "Tax & Regulatory Compliance Engine", "Automated compliance module generating reports formatted to meet the regulatory requirements of the Chit Funds Act, 1982, including Form 16 / TDS summaries and auditor certificates."),
        ("U", "Universal Search & AI Financial Copilot", "Natural language AI assistant in the search bar (e.g., 'Show members who owe for April and May', 'What is our expected balance after August draw?', 'Draft payment reminder for Munna')."),
        ("V", "Virtual Escrow & Multi-Sig Payout Approval", "Escrow-backed payout mechanism requiring dual digital signatures (e.g. Treasurer + President) before approving and releasing Rs. 6,000 lot prize disbursements."),
        ("W", "WhatsApp Conversational Chatbot", "Two-way WhatsApp AI bot where members can text 'BALANCE', 'PASSBOOK', or 'NEXT DRAW' and instantly receive interactive cards and downloadable PDF statements."),
        ("X", "XML & Tally Accounting Export Engine", "Direct XML and CSV export pipelines formatted specifically for instant import into Tally ERP, QuickBooks, and Zoho Books for formal accounting audits."),
        ("Y", "Yield & Internal Rate of Return (IRR)", "Financial analytics engine calculating the exact effective borrowing cost / investment return (IRR) for each member depending on which month they receive their lot payout."),
        ("Z", "Zero-Knowledge Solvency Proofs (ZK-Proofs)", "Cryptographic zero-knowledge proof mechanism allowing the fund to mathematically prove it is 100% solvent without exposing individual member payment amounts or identities to external third parties.")
    ]

    t_atoz_p2_data = [
        [Paragraph("<b>Code</b>", table_header_style), Paragraph("<b>Innovation Feature</b>", table_header_style), Paragraph("<b>Technical Architecture & Functional Specification</b>", table_header_style)]
    ]

    for code, title, desc in atoz_p2:
        t_atoz_p2_data.append([
            Paragraph(f"<b>{code}</b>", table_cell_bold),
            Paragraph(f"<b>{title}</b>", table_cell_bold),
            Paragraph(desc, table_cell_style)
        ])

    t_atoz_p2 = Table(t_atoz_p2_data, colWidths=[34, 138, 351])
    t_atoz_p2.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 2.2),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.2),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_atoz_p2)

    # =========================================================================
    # PAGE 6: DATABASE SCHEMA, SECURITY & VERIFICATION
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("6. Firestore Database Schema & Data Models", h1_style))
    story.append(Paragraph(
        "The application utilizes a normalized, high-performance Firestore NoSQL data architecture designed for low-latency queries and real-time synchronization.",
        body_style
    ))

    schema_data = [
        [Paragraph("<b>Collection</b>", table_header_style), Paragraph("<b>Document ID</b>", table_header_style), Paragraph("<b>Schema Fields & Types</b>", table_header_style), Paragraph("<b>Purpose</b>", table_header_style)],
        [
            Paragraph("<code>members</code>", table_cell_bold),
            Paragraph("<code>member_{serialNo}</code>", table_cell_style),
            Paragraph("<code>id</code>: string<br/><code>serialNo</code>: number<br/><code>name</code>: string<br/><code>active</code>: boolean", table_cell_style),
            Paragraph("Primary directory of all 28 registered members.", table_cell_style)
        ],
        [
            Paragraph("<code>monthlyLedger</code>", table_cell_bold),
            Paragraph("<code>member_{serialNo}</code>", table_cell_style),
            Paragraph("<code>memberId</code>: string<br/><code>January</code>...<code>December</code>: number (0-500+)", table_cell_style),
            Paragraph("Realtime 12-month payment balance matrix per member.", table_cell_style)
        ],
        [
            Paragraph("<code>payments</code>", table_cell_bold),
            Paragraph("<i>Auto UUID</i>", table_cell_style),
            Paragraph("<code>memberId</code>: string<br/><code>amount</code>: number<br/><code>paymentDate</code>: ISO timestamp<br/><code>note</code>: string", table_cell_style),
            Paragraph("Immutable audit trail of every collection transaction.", table_cell_style)
        ],
        [
            Paragraph("<code>lots</code>", table_cell_bold),
            Paragraph("<code>{MonthName}</code>", table_cell_style),
            Paragraph("<code>month</code>: string<br/><code>numberOfLots</code>: number (2 or 3)<br/><code>balanceBefore</code>: number<br/><code>balanceAfter</code>: number<br/><code>winners</code>: array [<code>serialNo</code>, <code>name</code>, <code>lotAmount</code>, <code>lotDate</code>]", table_cell_style),
            Paragraph("Draw results, winner records, and carry-over balances.", table_cell_style)
        ],
        [
            Paragraph("<code>settings</code>", table_cell_bold),
            Paragraph("<code>kuriSettings</code>", table_cell_style),
            Paragraph("<code>kuriName</code>: string<br/><code>monthlyContribution</code>: 500<br/><code>monthlyTarget</code>: 14000<br/><code>year</code>: 2026<br/><code>seedCompleted</code>: boolean", table_cell_style),
            Paragraph("Global scheme configuration parameters.", table_cell_style)
        ]
    ]

    t_schema = Table(schema_data, colWidths=[75, 95, 213, 140])
    t_schema.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_schema)
    story.append(Spacer(1, 6))

    story.append(Paragraph("7. Security Rules & Verification Checklist", h1_style))

    sec_rules_text = (
        "<b>Recommended Firestore Security Rules:</b><br/>"
        "<code>rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { "
        "match /{document=**} { allow read: if request.auth != null; "
        "allow write: if request.auth != null && request.auth.token.firebase.sign_in_provider != 'anonymous'; } } }</code>"
    )
    story.append(create_callout_box("FIRESTORE SECURITY CONFIGURATION", sec_rules_text, bg_hex="#F8FAFC", border_hex="#0F766E", text_color="#0F172A"))
    story.append(Spacer(1, 5))

    checklist_data = [
        [Paragraph("<b>Verification Area</b>", table_header_style), Paragraph("<b>Test Procedure</b>", table_header_style), Paragraph("<b>Expected Outcome</b>", table_header_style), Paragraph("<b>Status</b>", table_header_style)],
        [Paragraph("<b>Mathematical Equilibrium</b>", table_cell_bold), Paragraph("Sum all monthly collections & prize payouts.", table_cell_style), Paragraph("Turnover = Rs. 168k, Payouts = Rs. 168k, Carried = Rs. 0.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
        [Paragraph("<b>Inline Matrix Editing</b>", table_cell_bold), Paragraph("Edit cell value in Kuri Board & press Enter.", table_cell_style), Paragraph("Firestore updates instantly and footer totals adjust.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
        [Paragraph("<b>Waterfall Allocation</b>", table_cell_bold), Paragraph("Enter Rs. 1,500 for member with past dues.", table_cell_style), Paragraph("Credits oldest 3 unpaid months sequentially.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
        [Paragraph("<b>Lot Eligibility Filter</b>", table_cell_bold), Paragraph("Open Lot Draw dropdown.", table_cell_style), Paragraph("Past winners and members with dues are excluded.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
        [Paragraph("<b>Wheel of Fortune Canvas</b>", table_cell_bold), Paragraph("Click 'Spin' button in Draw Panel.", table_cell_style), Paragraph("Wheel spins with realistic deceleration and picks winner.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
        [Paragraph("<b>JSON Backup / Restore</b>", table_cell_bold), Paragraph("Export database snapshot & test restore.", table_cell_style), Paragraph("Complete schema matches and state is restored flawlessly.", table_cell_style), Paragraph("<font color='#059669'><b>PASSED</b></font>", table_cell_center)],
    ]

    t_check = Table(checklist_data, colWidths=[110, 155, 203, 55])
    t_check.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), C_PRIMARY),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, C_BG_LIGHT]),
        ('TOPPADDING', (0,0), (-1,-1), 2.5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.5),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
    ]))
    story.append(t_check)
    story.append(Spacer(1, 6))

    # Concluding remarks
    concl_text = (
        "<b>Document Conclusion:</b> This blueprint establishes the definitive technical and architectural standard "
        "for KL2 Kuri Manager. All stakeholders and engineers can utilize this document as an authoritative reference "
        "for ongoing maintenance, audit compliance, and implementation of the complete A-to-Z innovation roadmap."
    )
    story.append(create_callout_box("OPERATIONAL SIGN-OFF", concl_text, bg_hex="#F0FDF4", border_hex="#059669", text_color="#064E3B"))

    # Build Document
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated PDF: {filename}")

if __name__ == "__main__":
    output_pdf = os.path.join(os.getcwd(), "KL2_Kuri_App_Complete_Details_and_Ideas.pdf")
    build_pdf(output_pdf)
