package com.spareiq.service;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

@Component
public class SampleWorkbookBuilder {

    public byte[] buildSampleWorkbookBytes() throws IOException {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            CellStyle headerStyle = wb.createCellStyle();
            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            buildSuppliersSheet(wb, headerStyle);
            buildAssetsSheet(wb, headerStyle);
            buildPartsSheet(wb, headerStyle);
            buildTransactionsSheet(wb, headerStyle);
            buildWorkOrdersSheet(wb, headerStyle);
            buildDemandHistorySheet(wb, headerStyle);
            buildKeywordDictionarySheet(wb, headerStyle);
            buildPurchaseOrdersSheet(wb, headerStyle);

            wb.write(out);
            return out.toByteArray();
        }
    }

    public void ensureSampleWorkbookOnDisk(Path path) throws IOException {
        if (Files.exists(path)) {
            return;
        }
        if (path.getParent() != null) {
            Files.createDirectories(path.getParent());
        }
        Files.write(path, buildSampleWorkbookBytes());
    }

    private void buildSuppliersSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("supplier_master");
        addRow(s, 0, headerStyle,
                "supplier_code", "supplier_name", "location", "contact_name", "contact_email", "contact_phone",
                "avg_lead_time_days", "quality_rating", "payment_terms", "preferred_supplier");

        List<Object[]> rows = List.of(
                new Object[]{"SUP001", "Siemens Motion & Drives", "Munich, Germany", "Lukas Weber", "l.weber@siemens-drives.example", "+49-89-555-0101", 10, 4.8, "Net 30", true},
                new Object[]{"SUP002", "SKF Precision Bearings", "Gothenburg, Sweden", "Astrid Lindqvist", "astrid@skf-bearings.example", "+46-31-555-0142", 6, 4.9, "Net 45", true},
                new Object[]{"SUP003", "Parker Hannifin Hydraulics", "Cleveland, OH, USA", "Marcus Vance", "mvance@parker-hyd.example", "+1-216-555-0188", 12, 4.5, "Net 30", true},
                new Object[]{"SUP004", "Bosch Rexroth Industrial", "Stuttgart, Germany", "Hannah Becker", "h.becker@rexroth-ind.example", "+49-711-555-0192", 18, 4.2, "Net 60", false},
                new Object[]{"SUP005", "Festo Pneumatics Corp", "Esslingen, Germany", "Daniel Bauer", "dbauer@festo-pneu.example", "+49-711-555-0133", 7, 4.7, "Net 30", true},
                new Object[]{"SUP006", "Mitsubishi Electric Automation", "Nagoya, Japan", "Kenji Sato", "k.sato@mitsubishi-auto.example", "+81-52-555-0174", 21, 4.4, "Net 45", false},
                new Object[]{"SUP007", "Schneider Controls Ltd", "Lyon, France", "Claire Moreau", "cmoreau@schneider-ctrl.example", "+33-4-555-0165", 9, 4.6, "Net 30", true},
                new Object[]{"SUP008", "Apex Heavy Spindles", "Detroit, MI, USA", "Robert Miller", "rmiller@apex-spindles.example", "+1-313-555-0119", 25, 3.6, "Net 15", false}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void buildAssetsSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("asset_master");
        addRow(s, 0, headerStyle,
                "machine_code", "machine_name", "machine_category", "plant_location", "manufacturer",
                "asset_criticality", "failure_history_count", "last_maintenance_date", "next_planned_maintenance",
                "downtime_hours", "primary_failure_mode", "operational_status");

        List<Object[]> rows = List.of(
                new Object[]{"MCH001", "CNC Machining Center A1", "CNC Milling", "Bay A - Line 1", "DMG Mori", "CRITICAL", 5, "2026-08-15", "2026-12-10", 48.5, "Spindle Drive Overheat", "AT_RISK"},
                new Object[]{"MCH002", "Hydraulic Press HP-400", "Metal Forming", "Bay B - Line 2", "Schuler", "CRITICAL", 6, "2026-09-01", "2026-12-12", 64.0, "Hydraulic Pressure Drop", "AT_RISK"},
                new Object[]{"MCH003", "Automated Conveyor Line C2", "Material Handling", "Assembly Hall C", "Dematic", "HIGH", 3, "2026-10-20", "2026-12-22", 19.5, "Bearing Seizure", "OPERATIONAL"},
                new Object[]{"MCH004", "Robotic Welding Cell RW-08", "Robotics", "Welding Zone 1", "KUKA", "CRITICAL", 4, "2026-09-25", "2026-12-18", 38.0, "Servo Axis Fault", "OPERATIONAL"},
                new Object[]{"MCH005", "Injection Molding Unit IM-12", "Polymer Forming", "Bay D - Plastics", "Engel", "HIGH", 2, "2026-11-05", "2027-01-15", 14.0, "Proportional Valve Drift", "OPERATIONAL"},
                new Object[]{"MCH006", "Industrial Air Compressor AC-50", "Utilities", "Utility Room U1", "Atlas Copco", "CRITICAL", 7, "2026-07-30", "2026-12-08", 72.5, "Seal Blowout & Thermal Trip", "DOWN"},
                new Object[]{"MCH007", "Stamping Press SP-200", "Metal Forming", "Bay B - Line 1", "Aida", "HIGH", 3, "2026-10-12", "2026-12-28", 24.0, "Clutch Actuator Wear", "OPERATIONAL"},
                new Object[]{"MCH008", "Heat Treatment Furnace HT-03", "Thermal Processing", "Foundry Wing", "Ipsen", "MEDIUM", 1, "2026-11-10", "2027-02-01", 8.0, "Thermocouple Drift", "OPERATIONAL"},
                new Object[]{"MCH009", "Packaging Robot PK-10", "Packaging", "End-of-Line E2", "FANUC", "MEDIUM", 2, "2026-10-28", "2027-01-10", 11.5, "Vacuum Gripper Leak", "OPERATIONAL"},
                new Object[]{"MCH010", "Overhead Gantry Crane OC-05", "Material Handling", "Bay A - Main", "Konecranes", "HIGH", 2, "2026-09-18", "2026-12-20", 16.0, "Brake Solenoid Fatigue", "MAINTENANCE"},
                new Object[]{"MCH011", "Fiber Laser Cutter LC-3000", "Laser Processing", "Bay C - Sheet", "TRUMPF", "HIGH", 4, "2026-08-22", "2026-12-14", 31.0, "Chiller Flow Fault", "AT_RISK"},
                new Object[]{"MCH012", "Cooling Tower Chiller CT-02", "Utilities", "Utility Yard U2", "Trane", "MEDIUM", 1, "2026-11-18", "2027-01-25", 6.5, "Pump Cavitation", "OPERATIONAL"}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void buildPartsSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("parts_master");
        addRow(s, 0, headerStyle,
                "part_code", "part_number", "part_name", "category", "manufacturer",
                "compatible_machine_code", "supplier_code", "current_stock", "reserved_stock",
                "minimum_stock", "safety_stock", "unit_cost", "monthly_demand", "lead_time_days",
                "criticality", "storage_location", "unit_of_measure", "last_consumption_date");

        List<Object[]> rows = List.of(
                new Object[]{"SP0001", "PN-SM-5001", "Industrial Servo Motor 5kW", "Motors & Drives", "Siemens", "MCH001", "SUP001", 8, 3, 10, 5, 1850.00, 12.5, 10, "CRITICAL", "A1-R02", "PCS", "2026-11-28"},
                new Object[]{"SP0002", "PN-BB-6208", "Precision Ball Bearing 6208-2RS", "Bearings & Seals", "SKF", "MCH003", "SUP002", 45, 5, 12, 6, 48.50, 15.0, 6, "MEDIUM", "B2-R04", "PCS", "2026-11-30"},
                new Object[]{"SP0003", "PN-HP-3300", "High-Pressure Hydraulic Pump", "Hydraulics", "Parker", "MCH002", "SUP003", 4, 1, 8, 4, 2400.00, 8.0, 12, "CRITICAL", "C1-R01", "PCS", "2026-12-01"},
                new Object[]{"SP0004", "PN-PV-410", "Proportional Directional Valve", "Hydraulics", "Bosch Rexroth", "MCH005", "SUP004", 2, 2, 6, 3, 1290.00, 5.5, 18, "CRITICAL", "C1-R03", "PCS", "2026-11-26"},
                new Object[]{"SP0005", "PN-AS-901", "Rotary Shaft Seal Kit", "Bearings & Seals", "SKF", "MCH006", "SUP002", 3, 2, 10, 5, 115.00, 9.0, 6, "CRITICAL", "B2-R06", "SET", "2026-12-02"},
                new Object[]{"SP0006", "PN-SP-770", "High-Speed CNC Spindle Cartridge", "Spindles & Tooling", "Apex", "MCH001", "SUP008", 1, 1, 3, 2, 5400.00, 2.5, 25, "CRITICAL", "A1-R01", "PCS", "2026-11-19"},
                new Object[]{"SP0007", "PN-PLC-24V", "PLC Analog Input Module 8CH", "Sensors & PLC", "Siemens", "MCH004", "SUP001", 14, 2, 6, 3, 620.00, 3.0, 10, "HIGH", "E1-R02", "PCS", "2026-11-22"},
                new Object[]{"SP0008", "PN-PN-120", "Pneumatic Actuator Cylinder 63mm", "Pneumatics", "Festo", "MCH007", "SUP005", 22, 2, 8, 4, 310.00, 6.0, 7, "MEDIUM", "D1-R05", "PCS", "2026-11-29"},
                new Object[]{"SP0009", "PN-SR-882", "Laser Optical Collimator Lens", "Optics & Laser", "TRUMPF", "MCH011", "SUP006", 2, 1, 5, 3, 1650.00, 4.0, 21, "HIGH", "F1-R01", "PCS", "2026-11-25"},
                new Object[]{"SP0010", "PN-VF-550", "Variable Frequency Drive 15kW", "Motors & Drives", "Mitsubishi", "MCH003", "SUP006", 5, 1, 6, 3, 1480.00, 4.5, 21, "HIGH", "A2-R03", "PCS", "2026-11-21"},
                new Object[]{"SP0011", "PN-FL-204", "Hydraulic Return Line Filter", "Hydraulics", "Parker", "MCH002", "SUP003", 85, 5, 15, 8, 65.00, 7.0, 12, "LOW", "C2-R02", "PCS", "2026-11-27"},
                new Object[]{"SP0012", "PN-BR-310", "Crane Electromagnetic Brake Coil", "Electrical Switchgear", "Schneider", "MCH010", "SUP007", 4, 1, 5, 3, 490.00, 3.5, 9, "HIGH", "E2-R01", "PCS", "2026-11-18"},
                new Object[]{"SP0013", "PN-CH-404", "Chiller Coolant Circulation Pump", "Thermal & Cooling", "Bosch Rexroth", "MCH011", "SUP004", 3, 1, 6, 3, 980.00, 4.2, 18, "HIGH", "F2-R02", "PCS", "2026-11-30"},
                new Object[]{"SP0014", "PN-VG-115", "Vacuum Gripper Suction Pad Set", "Pneumatics", "Festo", "MCH009", "SUP005", 64, 4, 14, 6, 42.00, 5.0, 7, "LOW", "D2-R04", "SET", "2026-11-20"},
                new Object[]{"SP0015", "PN-TC-900", "Type-K High-Temp Thermocouple", "Sensors & PLC", "Schneider", "MCH008", "SUP007", 36, 0, 10, 4, 95.00, 2.0, 9, "MEDIUM", "E1-R05", "PCS", "2026-10-14"},
                new Object[]{"SP0016", "PN-CL-710", "Heavy Duty Friction Clutch Plate", "Mechanical Transmission", "Apex", "MCH007", "SUP008", 6, 2, 7, 3, 740.00, 4.0, 25, "HIGH", "B1-R03", "PCS", "2026-11-24"},
                new Object[]{"SP0017", "PN-CT-102", "Compressor Intake Air Filter", "Utilities & Filtration", "Atlas Copco", "MCH006", "SUP003", 5, 2, 10, 5, 130.00, 8.5, 12, "CRITICAL", "C3-R01", "PCS", "2026-12-03"},
                new Object[]{"SP0018", "PN-RB-600", "Robotic Wrist Harmonic Reducer", "Robotics & Motion", "Mitsubishi", "MCH004", "SUP006", 2, 0, 4, 2, 3150.00, 2.2, 21, "CRITICAL", "A3-R01", "PCS", "2026-11-12"},
                new Object[]{"SP0019", "PN-CB-250", "Molded Case Circuit Breaker 250A", "Electrical Switchgear", "Schneider", "MCH008", "SUP007", 28, 0, 6, 3, 280.00, 0.0, 9, "LOW", "E3-R04", "PCS", "2025-11-05"},
                new Object[]{"SP0020", "PN-GL-800", "Legacy Graphite Bushings Pack", "Bearings & Seals", "SKF", "MCH010", "SUP002", 42, 0, 8, 4, 140.00, 0.0, 6, "LOW", "B3-R09", "SET", "2025-09-12"},
                new Object[]{"SP0021", "PN-EX-520", "Cooling Tower Fan Drive Belt", "Mechanical Transmission", "SKF", "MCH012", "SUP002", 52, 2, 10, 5, 58.00, 3.0, 6, "MEDIUM", "B1-R07", "PCS", "2026-11-15"},
                new Object[]{"SP0022", "PN-PS-305", "24VDC Industrial Power Supply 20A", "Electrical Switchgear", "Siemens", "MCH004", "SUP001", 16, 2, 8, 4, 245.00, 4.5, 10, "MEDIUM", "E2-R05", "PCS", "2026-11-28"},
                new Object[]{"SP0023", "PN-SN-440", "Inductive Proximity Sensor M12", "Sensors & PLC", "Festo", "MCH003", "SUP005", 19, 3, 12, 5, 72.00, 8.0, 7, "MEDIUM", "E1-R01", "PCS", "2026-12-01"},
                new Object[]{"SP0024", "PN-HV-910", "Solenoid Pilot Control Valve", "Pneumatics", "Festo", "MCH005", "SUP005", 7, 3, 8, 4, 210.00, 5.5, 7, "HIGH", "D1-R02", "PCS", "2026-11-29"}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void buildTransactionsSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("inventory_transactions");
        addRow(s, 0, headerStyle,
                "transaction_code", "part_code", "machine_code", "transaction_type",
                "quantity", "unit_cost", "transaction_date", "reference_no", "notes");

        String[][] txSeeds = {
                {"TX-2026-001", "SP0001", "MCH001", "ISSUE", "3", "1850.00", "2026-11-03T09:15:00", "WO-2026-001", "Replaced servo axis motor"},
                {"TX-2026-002", "SP0001", "MCH001", "RESERVATION", "3", "1850.00", "2026-11-28T11:30:00", "WO-2026-011", "Reserved for CNC preventive overhaul"},
                {"TX-2026-003", "SP0002", "MCH003", "RECEIPT", "30", "48.50", "2026-10-18T14:20:00", "PO-2026-002", "Bulk bearing replenishment"},
                {"TX-2026-004", "SP0002", "MCH003", "ISSUE", "6", "48.50", "2026-11-25T16:10:00", "WO-2026-005", "Conveyor roller bearing replacement"},
                {"TX-2026-005", "SP0003", "MCH002", "ISSUE", "2", "2400.00", "2026-11-20T08:40:00", "WO-2026-002", "Emergency hydraulic pump swap"},
                {"TX-2026-006", "SP0003", "MCH002", "RESERVATION", "1", "2400.00", "2026-12-01T10:00:00", "WO-2026-012", "Held for HP-400 pressure inspection"},
                {"TX-2026-007", "SP0004", "MCH005", "ISSUE", "2", "1290.00", "2026-11-16T13:05:00", "WO-2026-006", "Proportional valve calibration replacement"},
                {"TX-2026-008", "SP0004", "MCH005", "RESERVATION", "2", "1290.00", "2026-11-26T09:45:00", "WO-2026-014", "Reserved for molding line PM"},
                {"TX-2026-009", "SP0005", "MCH006", "ISSUE", "4", "115.00", "2026-11-29T07:50:00", "WO-2026-003", "Compressor shaft seal failure"},
                {"TX-2026-010", "SP0006", "MCH001", "RESERVATION", "1", "5400.00", "2026-11-19T15:15:00", "WO-2026-011", "Allocated to CNC spindle rebuild"},
                {"TX-2026-011", "SP0007", "MCH004", "RECEIPT", "8", "620.00", "2026-10-25T12:00:00", "PO-2026-005", "PLC spares restock"},
                {"TX-2026-012", "SP0008", "MCH007", "ISSUE", "3", "310.00", "2026-11-14T10:30:00", "WO-2026-007", "Stamping press actuator replacement"},
                {"TX-2026-013", "SP0009", "MCH011", "ISSUE", "2", "1650.00", "2026-11-25T14:55:00", "WO-2026-009", "Laser optics alignment repair"},
                {"TX-2026-014", "SP0010", "MCH003", "ISSUE", "1", "1480.00", "2026-11-21T11:20:00", "WO-2026-008", "Conveyor VFD fault replacement"},
                {"TX-2026-015", "SP0011", "MCH002", "RECEIPT", "50", "65.00", "2026-09-10T09:00:00", "PO-2026-003", "Annual filter blanket order"},
                {"TX-2026-016", "SP0013", "MCH011", "ISSUE", "2", "980.00", "2026-11-30T16:40:00", "WO-2026-015", "Laser chiller pump replacement"},
                {"TX-2026-017", "SP0016", "MCH007", "ISSUE", "2", "740.00", "2026-11-24T13:30:00", "WO-2026-010", "Clutch wear repair"},
                {"TX-2026-018", "SP0017", "MCH006", "ISSUE", "5", "130.00", "2026-12-03T08:15:00", "WO-2026-003", "Intake filter clogged replacement"},
                {"TX-2026-019", "SP0022", "MCH004", "RECEIPT", "10", "245.00", "2026-10-12T10:45:00", "PO-2026-001", "Power supply restock"},
                {"TX-2026-020", "SP0023", "MCH003", "ISSUE", "4", "72.00", "2026-12-01T15:00:00", "WO-2026-016", "Replaced proximity sensors"}
        };
        for (int i = 0; i < txSeeds.length; i++) {
            addRow(s, i + 1, null, (Object[]) txSeeds[i]);
        }
    }

    private void buildWorkOrdersSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("maintenance_work_orders");
        addRow(s, 0, headerStyle,
                "work_order_code", "machine_code", "part_code", "required_part_qty", "title", "description",
                "failure_mode", "maintenance_type", "priority", "status", "scheduled_date", "completed_date",
                "downtime_hours", "estimated_cost", "actual_cost", "assigned_technician");

        List<Object[]> rows = List.of(
                new Object[]{"WO-2026-001", "MCH001", "SP0001", 2, "CNC Spindle Servo Replacement", "Completed emergency servo drive replacement", "Spindle Drive Overheat", "CORRECTIVE", "CRITICAL", "COMPLETED", "2026-11-02", "2026-11-03", 14.5, 4200.00, 4450.00, "R. Carter"},
                new Object[]{"WO-2026-002", "MCH002", "SP0003", 2, "Hydraulic Pump Pressure Restoration", "Replaced failed main hydraulic pump", "Hydraulic Pressure Drop", "EMERGENCY", "EMERGENCY", "COMPLETED", "2026-11-19", "2026-11-20", 18.0, 5200.00, 5600.00, "M. Alvarez"},
                new Object[]{"WO-2026-003", "MCH006", "SP0005", 3, "Compressor Blowout Recovery", "Seal blowout and intake filter clog causing thermal trip", "Seal Blowout & Thermal Trip", "EMERGENCY", "EMERGENCY", "WAITING_PARTS", "2026-12-08", "", 22.0, 2800.00, "", "J. Patel"},
                new Object[]{"WO-2026-004", "MCH006", "SP0017", 4, "Compressor Air Filtration Overhaul", "Replace clogged intake filters and inspect rotor", "Seal Blowout & Thermal Trip", "CORRECTIVE", "CRITICAL", "OPEN", "2026-12-10", "", 12.0, 1100.00, "", "J. Patel"},
                new Object[]{"WO-2026-005", "MCH003", "SP0002", 6, "Conveyor Drive Bearing PM", "Routine bearing swap on main conveyor line", "Bearing Seizure", "PREVENTIVE", "MEDIUM", "COMPLETED", "2026-11-24", "2026-11-25", 4.5, 650.00, 620.00, "S. Kim"},
                new Object[]{"WO-2026-006", "MCH005", "SP0004", 2, "Molding Valve Calibration", "Replaced drifting proportional directional valve", "Proportional Valve Drift", "CORRECTIVE", "HIGH", "COMPLETED", "2026-11-15", "2026-11-16", 7.0, 2900.00, 2980.00, "L. Chen"},
                new Object[]{"WO-2026-007", "MCH007", "SP0008", 3, "Stamping Press Pneumatic Check", "Replaced worn actuator cylinders", "Clutch Actuator Wear", "PREVENTIVE", "MEDIUM", "COMPLETED", "2026-11-13", "2026-11-14", 5.5, 1300.00, 1240.00, "R. Carter"},
                new Object[]{"WO-2026-008", "MCH003", "SP0010", 1, "Conveyor VFD Replacement", "Inverter fault reset and replacement", "Bearing Seizure", "CORRECTIVE", "HIGH", "COMPLETED", "2026-11-21", "2026-11-21", 6.0, 1850.00, 1800.00, "S. Kim"},
                new Object[]{"WO-2026-009", "MCH011", "SP0009", 2, "Laser Collimator Optics Service", "Lens contamination replacement and beam calibration", "Chiller Flow Fault", "CORRECTIVE", "HIGH", "COMPLETED", "2026-11-25", "2026-11-25", 8.0, 3800.00, 3750.00, "A. Novak"},
                new Object[]{"WO-2026-010", "MCH007", "SP0016", 2, "Press Friction Clutch Overhaul", "Replaced worn clutch plates", "Clutch Actuator Wear", "CORRECTIVE", "HIGH", "COMPLETED", "2026-11-23", "2026-11-24", 9.0, 1950.00, 2050.00, "R. Carter"},
                new Object[]{"WO-2026-011", "MCH001", "SP0001", 4, "CNC A1 Spindle & Motor Overhaul", "Overdue critical preventive overhaul on CNC Machining Center A1", "Spindle Drive Overheat", "PREVENTIVE", "CRITICAL", "IN_PROGRESS", "2026-12-10", "", 10.0, 8400.00, "", "M. Alvarez"},
                new Object[]{"WO-2026-012", "MCH002", "SP0003", 3, "HP-400 Main Hydraulic Rebuild", "Waiting on hydraulic pump replenishment for overdue PM", "Hydraulic Pressure Drop", "PREVENTIVE", "CRITICAL", "WAITING_PARTS", "2026-12-12", "", 16.0, 7900.00, "", "M. Alvarez"},
                new Object[]{"WO-2026-013", "MCH004", "SP0018", 2, "Welding Robot Wrist Reducer PM", "Inspect harmonic drive and backlash", "Servo Axis Fault", "PREVENTIVE", "HIGH", "SCHEDULED", "2026-12-18", "", 6.0, 6800.00, "", "L. Chen"},
                new Object[]{"WO-2026-014", "MCH005", "SP0004", 2, "IM-12 Proportional Valve PM", "Scheduled valve flush and spare replacement", "Proportional Valve Drift", "PREVENTIVE", "HIGH", "WAITING_PARTS", "2026-12-19", "", 5.0, 3100.00, "", "L. Chen"},
                new Object[]{"WO-2026-015", "MCH011", "SP0013", 2, "Laser Chiller Pump Inspection", "Low coolant flow alarm investigation", "Chiller Flow Fault", "INSPECTION", "HIGH", "OPEN", "2026-12-14", "", 6.5, 2400.00, "", "A. Novak"},
                new Object[]{"WO-2026-016", "MCH003", "SP0023", 4, "Conveyor Sensor Array Check", "Replace intermittent proximity sensors", "Bearing Seizure", "INSPECTION", "LOW", "SCHEDULED", "2026-12-22", "", 2.5, 550.00, "", "S. Kim"},
                new Object[]{"WO-2026-017", "MCH010", "SP0012", 2, "Gantry Crane Brake Solenoid PM", "Active brake coil inspection and test", "Brake Solenoid Fatigue", "PREVENTIVE", "HIGH", "IN_PROGRESS", "2026-12-14", "", 8.0, 1450.00, "", "R. Carter"},
                new Object[]{"WO-2026-018", "MCH009", "SP0014", 6, "Packaging Gripper Seal PM", "Routine vacuum cup replacement", "Vacuum Gripper Leak", "PREVENTIVE", "LOW", "SCHEDULED", "2027-01-10", "", 2.0, 400.00, "", "S. Kim"}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void buildDemandHistorySheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("demand_history");
        addRow(s, 0, headerStyle,
                "part_code", "machine_code", "period_date", "granularity", "actual_quantity", "notes");

        // 12 months of deterministic realistic manufacturing demand (2025-12-01 to 2026-11-01)
        LocalDate start = LocalDate.of(2025, 12, 1);
        Object[][] profiles = {
                // partCode, machineCode, baseQty, monthlyTrend, seasonalAmp
                {"SP0001", "MCH001", 6.0, 0.75, 1.0},   // strong increasing trend -> ~14-15 expected next month
                {"SP0002", "MCH003", 14.5, 0.05, 1.5},  // steady ~15/mo
                {"SP0003", "MCH002", 6.0, 0.25, 0.8},   // rising toward ~8-9/mo
                {"SP0004", "MCH005", 4.5, 0.12, 0.6},
                {"SP0005", "MCH006", 7.0, 0.22, 1.2},
                {"SP0006", "MCH001", 2.0, 0.08, 0.4},
                {"SP0007", "MCH004", 2.8, 0.04, 0.5},
                {"SP0008", "MCH007", 5.5, 0.08, 0.9},
                {"SP0009", "MCH011", 3.2, 0.10, 0.5},
                {"SP0010", "MCH003", 4.0, 0.05, 0.7},
                {"SP0011", "MCH002", 6.8, 0.02, 0.8},
                {"SP0012", "MCH010", 3.0, 0.06, 0.4},
                {"SP0013", "MCH011", 3.2, 0.14, 1.8},   // strong summer/thermal seasonality
                {"SP0014", "MCH009", 4.8, 0.02, 0.6},
                {"SP0015", "MCH008", 2.0, 0.00, 0.5},
                {"SP0016", "MCH007", 3.4, 0.08, 0.6},
                {"SP0017", "MCH006", 6.5, 0.24, 1.4},
                {"SP0018", "MCH004", 2.0, 0.03, 0.3},
                {"SP0021", "MCH012", 2.2, 0.04, 1.6},   // seasonal cooling belt
                {"SP0022", "MCH004", 4.2, 0.04, 0.5},
                {"SP0023", "MCH003", 7.5, 0.08, 0.8},
                {"SP0024", "MCH005", 5.0, 0.06, 0.7}
                // SP0019 & SP0020 intentionally have 0 recent demand (dead / non-moving stock)
        };

        int rowIdx = 1;
        for (Object[] p : profiles) {
            String partCode = (String) p[0];
            String machineCode = (String) p[1];
            double base = (double) p[2];
            double trend = (double) p[3];
            double amp = (double) p[4];
            for (int m = 0; m < 12; m++) {
                LocalDate period = start.plusMonths(m);
                double seasonal = amp * Math.sin((m - 4) * Math.PI / 6.0);
                double qty = Math.max(1.0, Math.round((base + trend * m + seasonal) * 10.0) / 10.0);
                addRow(s, rowIdx++, null, partCode, machineCode, period.toString(), "MONTHLY", qty, "Monthly plant consumption");
            }
        }
        // Add recent weekly records for top critical parts so weekly granularity is supported by data
        String[] weeklyParts = {"SP0001", "SP0002", "SP0003", "SP0005"};
        double[] weeklyBase = {3.2, 3.6, 2.0, 2.2};
        LocalDate weekStart = LocalDate.of(2026, 9, 28);
        for (int i = 0; i < weeklyParts.length; i++) {
            for (int w = 0; w < 10; w++) {
                double val = Math.max(1.0, Math.round((weeklyBase[i] + (w % 3) * 0.4) * 10.0) / 10.0);
                addRow(s, rowIdx++, null, weeklyParts[i], "", weekStart.plusWeeks(w).toString(), "WEEKLY", val, "Weekly storeroom issue");
            }
        }
    }

    private void buildKeywordDictionarySheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("keyword_dictionary");
        addRow(s, 0, headerStyle,
                "keyword", "category", "mapped_entity_type", "mapped_code", "synonyms", "description");

        List<Object[]> rows = List.of(
                new Object[]{"servo motor", "Motors & Drives", "PART", "SP0001", "motor,drive,axis motor,cnc motor", "5kW CNC spindle servo motor"},
                new Object[]{"ball bearing", "Bearings & Seals", "PART", "SP0002", "bearing,6208,roller bearing", "Precision conveyor ball bearing"},
                new Object[]{"hydraulic pump", "Hydraulics", "PART", "SP0003", "pump,pressure pump,hp pump", "High-pressure hydraulic pump for HP-400"},
                new Object[]{"proportional valve", "Hydraulics", "PART", "SP0004", "directional valve,hydraulic valve", "Bosch Rexroth proportional valve"},
                new Object[]{"shaft seal", "Bearings & Seals", "PART", "SP0005", "seal kit,oil seal,compressor seal", "Rotary shaft seal kit for compressor"},
                new Object[]{"spindle cartridge", "Spindles & Tooling", "PART", "SP0006", "spindle,cnc spindle", "High-speed CNC spindle assembly"},
                new Object[]{"cnc machining center", "Machine", "ASSET", "MCH001", "cnc,machining center,mch001,a1", "Primary CNC Milling Center A1"},
                new Object[]{"hydraulic press", "Machine", "ASSET", "MCH002", "press,hp-400,mch002", "400-ton metal forming hydraulic press"},
                new Object[]{"air compressor", "Machine", "ASSET", "MCH006", "compressor,ac-50,utility compressor", "Atlas Copco plant air compressor"},
                new Object[]{"stockout", "Risk", "ANALYTICS", "SHORTAGE", "shortage,out of stock,low stock,reorder", "Inventory shortage and replenishment risk"},
                new Object[]{"overstock", "Risk", "ANALYTICS", "OVERSTOCK", "excess,slow moving,dead stock,carrying cost", "Excess inventory and slow-moving parts"},
                new Object[]{"supplier delay", "Supplier", "ANALYTICS", "SUPPLIER", "late delivery,lead time,delayed po", "Supplier lead time and PO delivery delays"}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void buildPurchaseOrdersSheet(Workbook wb, CellStyle headerStyle) {
        Sheet s = wb.createSheet("purchase_orders");
        addRow(s, 0, headerStyle,
                "po_number", "supplier_code", "part_code", "ordered_quantity", "received_quantity", "unit_cost",
                "order_date", "promised_delivery_date", "actual_delivery_date", "status");

        List<Object[]> rows = List.of(
                new Object[]{"PO-2026-001", "SUP001", "SP0022", 10, 10, 245.00, "2026-10-01", "2026-10-11", "2026-10-12", "DELAYED"},
                new Object[]{"PO-2026-002", "SUP002", "SP0002", 30, 30, 48.50, "2026-10-12", "2026-10-18", "2026-10-18", "DELIVERED"},
                new Object[]{"PO-2026-003", "SUP003", "SP0011", 50, 50, 65.00, "2026-08-29", "2026-09-10", "2026-09-10", "DELIVERED"},
                new Object[]{"PO-2026-004", "SUP004", "SP0004", 4, 4, 1290.00, "2026-09-15", "2026-10-03", "2026-10-11", "DELAYED"},
                new Object[]{"PO-2026-005", "SUP001", "SP0007", 8, 8, 620.00, "2026-10-15", "2026-10-25", "2026-10-25", "DELIVERED"},
                new Object[]{"PO-2026-006", "SUP008", "SP0006", 2, 2, 5400.00, "2026-09-01", "2026-09-26", "2026-10-07", "DELAYED"},
                new Object[]{"PO-2026-007", "SUP006", "SP0009", 4, 4, 1650.00, "2026-10-01", "2026-10-22", "2026-10-29", "DELAYED"},
                new Object[]{"PO-2026-008", "SUP005", "SP0008", 12, 12, 310.00, "2026-10-20", "2026-10-27", "2026-10-27", "DELIVERED"},
                new Object[]{"PO-2026-009", "SUP007", "SP0012", 6, 6, 490.00, "2026-10-25", "2026-11-03", "2026-11-03", "DELIVERED"},
                new Object[]{"PO-2026-010", "SUP003", "SP0003", 6, 0, 2400.00, "2026-11-28", "2026-12-10", "", "DELAYED"},
                new Object[]{"PO-2026-011", "SUP004", "SP0013", 5, 0, 980.00, "2026-11-22", "2026-12-10", "", "DELAYED"},
                new Object[]{"PO-2026-012", "SUP008", "SP0016", 6, 0, 740.00, "2026-11-15", "2026-12-10", "", "DELAYED"},
                new Object[]{"PO-2026-013", "SUP001", "SP0001", 8, 0, 1850.00, "2026-12-06", "2026-12-16", "", "IN_TRANSIT"},
                new Object[]{"PO-2026-014", "SUP002", "SP0005", 10, 0, 115.00, "2026-12-09", "2026-12-15", "", "ORDERED"}
        );
        for (int i = 0; i < rows.size(); i++) {
            addRow(s, i + 1, null, rows.get(i));
        }
    }

    private void addRow(Sheet sheet, int rowIndex, CellStyle style, Object... values) {
        Row row = sheet.createRow(rowIndex);
        for (int c = 0; c < values.length; c++) {
            Cell cell = row.createCell(c);
            Object val = values[c];
            if (val instanceof Number num) {
                cell.setCellValue(num.doubleValue());
            } else if (val instanceof Boolean b) {
                cell.setCellValue(b);
            } else {
                cell.setCellValue(val != null ? val.toString() : "");
            }
            if (style != null) {
                cell.setCellStyle(style);
            }
        }
    }
}
