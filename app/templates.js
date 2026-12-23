/* AirSafe report template definitions.
   Section titles are FIXED (non-editable); every field/text block is user-editable.
   Block types: sub | field | fieldpair | text | table.  A section with photos:true renders the photo manager. */

"use strict";

const COMMON_COVER = (withArcp, withWorkOrder) => {
  const f = [
    { key: "siteAddress", label: "Site Address", type: "text" },
    { key: "assessor", label: "Assessor", type: "text", def: "Ahmad Shendi" },
    { key: "dateOfIssue", label: "Date of Issue", type: "date" },
    { key: "reportNo", label: "Report Number", type: "text", def: "AS-XXXX.XXX-R0X—V0.1-CLR" }
  ];
  if (withWorkOrder) f.push({ key: "workOrder", label: "Work Order Number", type: "text" });
  if (withArcp) f.push({ key: "arcpReviewed", label: "ARCP and WorkSafe Notification Reviewed", type: "yesno", def: "Yes" });
  return f;
};

const SIGNATURE_BLOCKS = [
  { type: "sub", text: "Clearance Certificate Issued by and Assessors License Number" },
  { type: "sigtext", key: "issuedBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" },
  { type: "sub", text: "Clearance Inspection Undertaken by and Assessors License Number" },
  { type: "sigtext", key: "undertakenBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" }
];

const CLIENT_INFO_BLOCKS = [
  { type: "field", key: "companyName", label: "2.1 Company Name/Individual’s" },
  { type: "field", key: "companyAddress", label: "2.2 Company Address/Individual’s" },
  { type: "field", key: "contactPerson", label: "2.3 Contact Person" },
  { type: "field", key: "clientPhone", label: "2.4 Phone" },
  { type: "field", key: "clientEmail", label: "2.5 Email" }
];

/* =========================================================================
   ACC 2026 — CLASS A
   ========================================================================= */
const TPL_CLASS_A = {
  id: "classA",
  tileName: "Clearance Certificate — Class A",
  shortName: "Class A Clearance Certificate",
  subtitle: "ACC 2026 — Class A",
  docTitle: "ASBESTOS CLEARANCE CERTIFICATE CLASS A",
  fileLabel: "Asbestos_Clearance_Certificate_ClassA",
  accent: "#1b1b6f",
  cover: { fields: COMMON_COVER(false, true), reportFields: ["dateOfIssue", "workOrder"] },
  sections: [
    {
      id: "s1", title: "CERTIFICATE SUMMARY", origIdx: 1,
      blocks: [
        { type: "field", key: "arcpReviewed", label: "1.0 ARCP and WorkSafe Notification Reviewed", fieldType: "checkbox", def: "Yes" },
        { type: "field", key: "smokeTest", label: "1.1 Smoke Test Inspection completed successfully", fieldType: "checkbox", def: "Yes" },
        { type: "sub", text: "1.2 Summary" },
        { type: "text", key: "summary", rows: 10, def:
`[FULL COMPLETION – USE IF APPLICABLE]
This Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the following location is fit for re-occupation.

Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos. ARCP and WorkSafe Notification were reviewed prior to commencement of works.

[STAGED WORKS – USE IF APPLICABLE]
This Clearance Certificate certifies that, in the opinion of Ahmad Shendi of AirSafe Ltd, the below mentioned location (See Section 3.5) for Stage X of X asbestos removal is fit for the remainder of the removal works to continue.

Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area for Stage X of X does not pose a risk to health and safety.

Please note; it is vitally important to note that this certificate is specifically for the (stage X of X) of the scheduled asbestos removal works. OR [it is vitally important to note that this certificate is specifically for the scope of works (NAME AREA AND ITEMS) removal mentioned within ARCP and WorkSafe Notification.]

No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see (Section 4.3) which mentions the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage X prior to commencement of any demolition and/ or refurbishment works.

[IF IN-SITU ITEMS PRESENT]
Strongly suspected asbestos [state type XXXXXXXX] directly [state location] the removal area was not considered a part of the scope of works and therefore will remain in-situ as mentioned in Section 4.3 of this report.

All of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.` }
      ]
    },
    { id: "s2", title: "2.0 CLIENT INFORMATION", blocks: CLIENT_INFO_BLOCKS },
    {
      id: "s3", title: "3.0 REMOVAL INFORMATION",
      blocks: [
        { type: "sub", text: "3.1 Date and Time of Inspection" },
        { type: "fieldpair", keys: ["inspDate", "inspTime"], labels: ["Date", "Time"], types: ["date", "time"] },
        { type: "field", key: "siteAddress3", label: "3.2 Site Address" },
        { type: "field", key: "supervisor", label: "3.3 Licensed Asbestos Removal Company Supervisor Name and Permit Number" },
        { type: "field", key: "removalCompany", label: "3.4 Licensed Asbestos Removal Company Name and Permit Number" },
        { type: "sub", text: "3.5 Asbestos Removal Location" },
        { type: "text", key: "removalLocation", rows: 2, def: "" },
        { type: "sub", text: "3.6 Scope of Works" },
        { type: "text", key: "scopeOfWorks", rows: 5, def:
`The list of removed friable Asbestos Containing Materials (ACMs):
• xxxx
• xxxx
• xxxx` },
        { type: "sub", text: "3.7 Specific Areas Inspected" },
        { type: "text", key: "areasInspected", rows: 6, def:
`The inspection of specified Asbestos removal work areas (post removal of ACMs):
• xxxx
• xxxx
• xxxx

Refer to the site layout and enclosure diagram (Appendix C) for the defined work areas and inspection boundaries.` }
      ]
    },
    {
      id: "s4", title: "4.0 VISUAL CLEARANCE INSPECTION",
      blocks: [
        { type: "sub", text: "4.1 Inspection Details" },
        { type: "text", key: "inspectionDetails", rows: 8, def:
`Upon completion of all asbestos removal activities (see Section 3.6 of this Clearance Certificate for details), a visual clearance inspection was carried out by AirSafe.

All works were undertaken in accordance with the Health and Safety at Work (Asbestos) Regulations 2016, and the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016), and the Good Practice Guidelines for Conducting Asbestos Air Monitoring and Clearance Inspections (April 2026).

The Asbestos Removal Control Plan (ARCP), WorkSafe Notification, and associated site layout/enclosure diagram provided by the removalist were reviewed prior to and during the clearance inspection to confirm the scope of works, removal methodology, and defined work areas. The diagram outlines the removal area, enclosure/work area, and relevant site features (including airlocks, baglocks, transit and waste routes, and DCU/skip locations where applicable). Refer to Appendix C, which the assessor confirms is representative of the removal works undertaken.` },
        { type: "sub", text: "4.2 Overview" },
        { type: "text", key: "overview", rows: 9, def:
`It is the opinion of the AirSafe assessor that the ACMs as mentioned in the Clearance Certificate (Section 3.6) have been removed “as far as reasonably practicable” to an acceptable industry standard. As far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos.

The inspection included all accessible areas within the enclosure, as well as the immediate surrounding areas, transit routes, and waste pathways associated with the removal works.

The defined area/s in which the enclosure was erected (see Section 3.6) and the areas immediately surrounding the enclosure were inspected and no visible asbestos debris was found.

[IF REMOVAL WORKS IS A STAGE OF FEW STAGES – REMOVE IF NOT REQUIRED]
Please Note: It is vitally important to note that this certificate is specifically for stage (X of X) of the scheduled asbestos removal works. No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see Section 4.3 which identifies the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage 2 prior to commencement of any demolition and/or refurbishment works.

See Appendix A for photographs taken prior to and following the removal of ACMs.` },
        { type: "table", key: "t421", title: "4.2.1 Stage 1 – Scope Confirmation",
          caption: "The following checks represent the completion of Stage 1 (scope confirmation) clearance requirements for friable asbestos removal works.",
          items: [
          "WorkSafe Notification Reviewed", "ARCP Reviewed", "Scope of Removal Matches ARCP", "Site Setup Matches ARCP" ] },
        { type: "table", key: "t422", title: "4.2.2 Stage 2 – Visual Inspection",
          caption: "The following checks represent the completion of Stage 2 (visual inspection) clearance requirements for friable asbestos removal works.",
          items: [
          "ACMs Removed", "No Visible Asbestos Debris", "Work Area Clean", "Transit and Waste Routes Clean" ] },
        { type: "table", key: "t423", title: "4.2.3 Stage 3 – Surface Testing by Dust Disturbance", itemHeader: "Condition", items: [
          "Area Dry", "NPUs Switched Off and Capped", "Dust Disturbance Conducted" ] },
        { type: "text", key: "stage3Note", rows: 3, def:
`Surface testing by dust disturbance was undertaken to simulate worst-case disturbance conditions prior to clearance airborne fibre monitoring.

No surface swab sampling was undertaken, in accordance with the WorkSafe New Zealand Good Practice Guidelines for Conducting Asbestos Air Monitoring and Clearance Inspections (April 2026).` },
        { type: "table", key: "t424", title: "4.2.4 Stage 4 – Final Assessment Following Enclosure Removal", items: [
          "Enclosure Removed", "Surrounding Areas Clean", "No Visible Asbestos Debris or Residual Contamination" ] },
        { type: "sub", text: "4.3 ACMs Remaining", toggle: "acmsRemaining" },
        { type: "text", key: "acmsRemaining", rows: 10, def:
`The following (assumed) ACMs were not included within the scope of works for this project. Therefore, it was not/they have not been removed and are to remain In-situ:
• XXXX
• XXXX

It is the recommendation of Ahmad Shendi of AirSafe that the suspected ACMs mentioned above are integrated into a site Asbestos Register and the associated Asbestos Management Plan (AMP).

OR

The following (assumed) ACMs were not included within (Stage X) scope of works for this project. Therefore, it was not removed and are to remain In-situ until its removal in Stage X of the project:
• Asbestos non-friable material mentioned within the planned stage X (Class B OR A removal) scope of works of project to be removed prior to the commencement of any demolition or refurbishment works.

The above-mentioned items will be removed as part of the stage X removal works commencing in the near future. A second clearance inspection must be carried out and a certificate must be issued prior to commencement of any future planned demolition or renovation works.

OR [IF DWELLING]
It is the recommendation of Ahmad Shendi of AirSafe that the suspected ACMs mentioned above are noted and its condition monitored and maintained. [Provide recommendation if in bad condition]. Any future works to the area which is likely to disturb the asbestos must firstly get the asbestos removed by specialised asbestos removal contractors prior to commencing works.

Please see (Appendix A) for photos of the in-situ material.` }
      ]
    },
    {
      id: "s5", title: "5.0 ASBESTOS AIRBORNE FIBRE MONITORING",
      blocks: [
        { type: "sub", text: "5.1 Work in Progress Monitoring" },
        { type: "text", key: "wipMonitoring", rows: 7, def:
`Work-in-progress airborne fibre monitoring was undertaken during the asbestos removal works on the following date(s): [INSERT DATE(S)].

The purpose of work-in-progress monitoring is to assess airborne fibre concentrations during removal activities and confirm the effectiveness of control measures in place.

IANZ accredited work-in-progress airborne fibre monitoring was carried out using the membrane filter method in accordance with AirSafe’s in-house technical procedures during the removal of the ACMs listed within Section 3.6 of this Clearance Certificate.

The fibre counting analysis of all airborne samples was completed by PROLABS at their IANZ accredited laboratory. Refer to Appendix B for details. Results are provided in Section 5.3.` },
        { type: "sub", text: "5.2 Clearance Monitoring" },
        { type: "text", key: "clearanceMonitoring", rows: 7, def:
`Clearance airborne fibre monitoring was undertaken on [INSERT DATE] following completion of surface testing by dust disturbance (see Section 4.2.3).

IANZ accredited clearance airborne fibre monitoring was carried out using the membrane filter method in accordance with AirSafe’s in-house technical procedures, following the completion of a visual inspection confirming that all ACMs included within the scope of works (Section 3.6) had been removed “as far as reasonably practicable” to a satisfactory level and to an acceptable industry standard.

The fibre counting analysis of all airborne samples was completed by PROLABS at their IANZ accredited laboratory. Refer to Appendix B for details. Results are provided in Section 5.3.

Airborne fibre monitoring was undertaken in accordance with recognised methods and guidance, including appropriate sampling techniques to meet clearance requirements.` },
        { type: "sub", text: "5.3 Asbestos Airborne Fibre Monitoring Results" },
        { type: "text", key: "monitoringResults", rows: 4, def:
`The fibre counting analysis of all asbestos airborne fibre monitoring was completed by PROLABS at their IANZ accredited laboratory. See Appendix B for details.

The laboratory analysis results of the airborne asbestos fibre monitoring reported less than the minimum detection limit of the method, which is <0.01 f/mL (refer to PROLAB Airborne Asbestos Monitoring Report xxxxx). See Appendix B for details.` }
      ]
    },
    {
      id: "s6", title: "6.0 NOTES AND LIMITATIONS",
      blocks: [
        { type: "text", key: "notesLimitations", rows: 16, def:
`All inspections are conducted in a professional manner, with due diligence and proper care. However, due to the incommensurate costs of potential damages or liability in relation to the cost of our consultancy services, AirSafe is unable to guarantee that all related ACMs and its associated hazard issues have been identified and/or addressed.

This Clearance Certificate and any visual inspection mentioned are specifically limited to both visible and accessible above ground surfaces only.

This Visual Clearance Inspection and Certificate is only for visible Asbestos containing materials within the areas inspected (see Section 3.6).

Unless specified, this Clearance Certificate does not represent a thorough site survey for Asbestos and therefore does not guarantee that any debris and/or dust present in and around the inspected former Asbestos work locations (see Section 3.6 and Section 3.7) are free of Asbestos.

Due to the nature of this inspection, it is likely that Asbestos containing/suspected materials could potentially be discovered below the ground surface and/or located in areas which were inaccessible or visually obscured during the inspection. AirSafe recommends the client or any other third party to consult professional advice from a qualified asbestos assessor if any suspected asbestos containing materials are discovered. Access to the area(s) should be restricted until professional advice has been sought from a qualified assessor such as AirSafe.

The nature of any structural framing surfaces such as rough-sawn/coarse timber framing or surfaces such as irregular, porous concrete, fibrous underlay to structural framing, or any other materials with similar characteristics mentioned in (see Section 3.7) has the potential to hold on to Asbestos Containing Dust (ACD). Therefore, while considering that such surfaces have been sprayed with PVA solution and HEPA vacuumed, AirSafe cannot guarantee that all ACD has been eliminated/cleared from the above-mentioned surfaces (see Section 3.7) and thus, does not constitute a part of this Clearance Certificate.

While conducting the Visual Inspection, the client did not request any Dust/Soil/ground samples to be collected from the former ACMs inspection areas mentioned in (Section 3.6). It was also viewed by AirSafe, as not being an essential component for the completion of the Clearance Inspection. As a result, the collection and analysis of validation Dust/Soil/ground samples was not undertaken and therefore, it does not constitute a part of this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

The Visual Inspection describes the observed conditions within the areas inspected upon the completion of remediation works. The inspection is dependent upon site conditions at the time. There is a possibility that site conditions may change as a result of further site works or activities, or natural unforeseen events in the future, and therefore this Clearance Certificate must not be considered accurate beyond the time of inspection.

AirSafe accepts no responsibility or liability for the work carried out by the Licensed Asbestos Removal Contractor and the completeness of the Asbestos removal works. It is the obligation of the appointed licensed Asbestos removal contractor to ensure the safety of their work and that it is completed competently by skilled and qualified staff. Furthermore, it is also their responsibility to abide by any laws, by-laws, methods and standards to the relevant legislation and codes of practice and that they seek all necessary approvals prior to commencing work.

This Clearance Certificate is limited to visible and accessible above ground surfaces only. The ground surface areas immediately below the removal area was surrounded by dense vegetation and long grass and were not visible or accessible at the time of the visual inspection. These areas were visually obscured and therefore not included in this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

This Clearance Certificate is limited to visible and accessible areas only. As areas beneath the croft adjacent to the work area were not accessible, there were excluded from this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

This document should not be utilized or relied upon for any purpose, unless the individual or party acknowledges on behalf of themselves and all other legal bodies they represent, the explicit acceptance and approval of the exclusions and limitations mentioned within this document.` }
      ]
    },
    {
      id: "s7", title: "7.0 RE-OCCUPATION",
      blocks: [
        { type: "text", key: "reoccupation", rows: 12, def:
`AirSafe is of the opinion that the asbestos to the scope of works specified removal work area(s)/location(s) mentioned within Section 3.6 have been removed “as far as reasonably practicable” to an acceptable industry standard. Furthermore, AirSafe is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos.

Accordingly, AirSafe is of the opinion that the area(s)/location(s) is suitable to re-occupy and for normal works to commence (Please refer to the limitations in Section 6.0 and ACM(s) remaining in-situ Section 4.3).

[IF REMOVAL IS A STAGE OF A FEW STAGES – REMOVE IF NOT REQUIRED]
Please note: It is vitally important to note that this certificate is specifically for the (stage X of X) of the scheduled asbestos removal works. No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see (Section 4.3) which mentions the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage 2 prior to commencement of any demolition and/ or refurbishment works.

“As far as reasonably practicable”, the defined area/s in which the enclosure was erected (see Section 3.6) and the area immediately surrounding the area where the enclosure was erected was inspected and no visible asbestos debris was found.

“As far as reasonably practicable”, the visible and accessible waste and transit routes have been inspected and no visible asbestos debris was found.

All of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.

While AirSafe carries out the work to the best of our ability, AirSafe shall have no liability to the Client and/or other associated third parties whatsoever for any loss, damage or expenses arising out of the performance or non-performance of the service.` },
        { type: "sub", text: "Clearance Certificate Issued by and Assessors License Number" },
        { type: "sigtext", key: "issuedBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" },
        { type: "sub", text: "Clearance Inspection Undertaken by and Assessors License Number" },
        { type: "sigtext", key: "undertakenBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" }
      ]
    },
    { id: "appA", title: "APPENDIX A – Photographs", photos: true, blocks: [] },
    { id: "appB", title: "APPENDIX B – Airborne Fibre Monitoring Reports", photos: true, attachments: true, blocks: [] },
    { id: "appC", title: "APPENDIX C – Site Layout and Enclosure Diagram (ARCP Extract)", photos: true, attachments: true, blocks: [] }
  ]
};

/* =========================================================================
   ACC 2026 — CLASS B
   ========================================================================= */
const TPL_CLASS_B = {
  id: "classB",
  tileName: "Clearance Certificate — Class B",
  shortName: "Class B Clearance Certificate",
  subtitle: "ACC 2026 — Class B",
  docTitle: "ASBESTOS CLEARANCE CERTIFICATE CLASS B",
  fileLabel: "Asbestos_Clearance_Certificate_ClassB",
  accent: "#2563ab",
  cover: { fields: COMMON_COVER(true, true), reportFields: ["dateOfIssue", "workOrder", "arcpReviewed"] },
  sections: [
    {
      id: "s1", title: "1.0 CERTIFICATE SUMMARY",
      blocks: [
        { type: "sub", text: "1.1 Summary" },
        { type: "text", key: "summary", rows: 12, def:
`(IF NO ADDITIONAL COMMENTS NEEDED)
This Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the following location is fit for re-occupation. Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos. ARCP and WorkSafe Notification were reviewed prior to commencement of works.

[IF REMOVAL WORKS IN A STAGE OF FEW STAGES FOR REMOVAL]
This Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the below mentioned location (See Section 3.5) for the stage (X of X) asbestos removal is fit for the remainder of the removal works to continue.

Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area for the stage (X of X) of the scope of works does not pose a risk to health and safety from exposure to asbestos. ARCP and WorkSafe Notification were reviewed prior to commencement of works.

Please note; it is vitally important to note that this certificate is specifically for the (stage X of X) of the scheduled asbestos removal works. OR [it is vitally important to note that this certificate is specifically for the scope of works (NAME AREA AND ITEMS) removal mentioned within ARCP and WorkSafe Notification.]

No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see (Section 4.3) which mentions the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage X prior to commencement of any demolition and/ or refurbishment works.

[IF IN-SITU ITEMS PRESENT]
Strongly suspected asbestos [state type of asbestos XXXXXXXX] directly [state location] the removal area was not considered a part of the scope of works and therefore will remain in-situ as mentioned in Section 4.3 of this report.

Please note; all of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.` }
      ]
    },
    { id: "s2", title: "2.0 CLIENT INFORMATION", blocks: CLIENT_INFO_BLOCKS },
    {
      id: "s3", title: "3.0 REMOVAL INFORMATION",
      blocks: [
        { type: "sub", text: "3.1 Date and Time of Inspection" },
        { type: "fieldpair", keys: ["inspDate", "inspTime"], labels: ["Date", "Time"], types: ["date", "time"] },
        { type: "field", key: "siteAddress3", label: "3.2 Site Address" },
        { type: "field", key: "supervisor", label: "3.3 Licensed Asbestos Removal Company Supervisor Name and Permit Number" },
        { type: "field", key: "removalCompany", label: "3.4 Licensed Asbestos Removal Company Name and Permit Number" },
        { type: "sub", text: "3.5 Asbestos Removal Location" },
        { type: "text", key: "removalLocation", rows: 2, def: "" },
        { type: "sub", text: "3.6 Scope of Works" },
        { type: "text", key: "scopeOfWorks", rows: 5, def:
`The list of removed non-friable Asbestos Containing Materials (ACMs):
• xxxx
• xxxx
• xxxx` },
        { type: "sub", text: "3.7 Specific Areas Inspected" },
        { type: "text", key: "areasInspected", rows: 6, def:
`The inspection of specified Asbestos removal work areas (post removal of ACMs):
• xxxx
• xxxx
• xxxx

Refer to Appendix D for site layout/enclosure diagram.` }
      ]
    },
    {
      id: "s4", title: "4.0 VISUAL CLEARANCE INSPECTION",
      blocks: [
        { type: "sub", text: "4.1 Inspection Details" },
        { type: "text", key: "inspectionDetails", rows: 6, def:
`Upon completion of all asbestos removal activities (see Section 3.6 of this Clearance Certificate for details), a visual clearance inspection was carried out by AirSafe. All works were undertaken in accordance with the Health and Safety at Work (Asbestos) Regulations 2016, and the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016), and current WorkSafe New Zealand guidance.

The Asbestos Removal Control Plan (ARCP), WorkSafe Notification, and associated site layout diagram were reviewed prior to and during the clearance inspection to confirm the scope of works and defined work areas, in accordance with current WorkSafe New Zealand guidance.` },
        { type: "sub", text: "4.2 Overview" },
        { type: "text", key: "overview", rows: 8, def:
`It is the opinion of the AirSafe assessor that the ACMs as mentioned in the Clearance Certificate (Section 3.6) have been removed “as far as reasonably practicable” to an acceptable industry standard. As far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos.

“As far as reasonably practicable”, the defined area/s of prior ACMs (see Section 3.6) have been visually inspected (including within one metre of visible and accessible surrounding area) and are considered to be free of visible residual/remnant ACM debris.

[IF REMOVAL WORKS IS A STAGE OF FEW STAGES – REMOVE IF NOT REQUIRED]
Please Note: It is vitally important to note that this certificate is specifically for the stage (X of X) of the scheduled asbestos removal works. No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see (Section 4.3) which mentions the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage 2 prior to commencement of any demolition and/ or refurbishment works.

[ADDITIONAL NOTES IF REQUIRED]
See Appendix A for attached Photographs prior and following the removal of ACMs.` },
        { type: "table", key: "t421", title: "4.2.1 Stage 1 – Scope Confirmation", itemHeader: "Site Details", items: [
          "WorkSafe Notification Viewed", "ARCP Viewed", "ARCP Site Layout Diagram Accurate",
          "ARCP Scope Matches Works Undertaken", "Removal Area Clearly Defined", "Waste/Transit Routes Identified" ] },
        { type: "field", key: "s1Status", label: "Stage 1 Status", fieldType: "select", options: ["Completed", "Not Completed"], def: "Completed" },
        { type: "field", key: "s1Assessor", label: "Stage 1 Assessor" },
        { type: "fieldpair", keys: ["s1Date", "s1Time"], labels: ["Stage 1 Date", "Stage 1 Time"], types: ["date", "time"] },
        { type: "table", key: "t422", title: "4.2.2 Stage 2 – Visual Inspection", itemHeader: "Inspection Details", items: [
          "All ACMs Removed (Section 3.6)", "No Visible Asbestos Debris", "Work Area Clean",
          "Surrounding Areas Clean", "Waste/Transit Routes Clean" ] },
        { type: "text", key: "stage2Note", rows: 2, def:
`A thorough visual inspection of all visible and accessible areas was undertaken to confirm that all ACMs have been removed and that no visible asbestos debris remains within the inspected areas.` },
        { type: "field", key: "s2Status", label: "Stage 2 Status", fieldType: "select", options: ["Completed", "Not Completed"], def: "Completed" },
        { type: "field", key: "s2Assessor", label: "Stage 2 Assessor" },
        { type: "fieldpair", keys: ["s2Date", "s2Time"], labels: ["Stage 2 Date", "Stage 2 Time"], types: ["date", "time"] },
        { type: "sub", text: "4.3 ACMs Remaining", toggle: "acmsRemaining" },
        { type: "text", key: "acmsRemaining", rows: 10, def:
`The following (assumed) ACMs were not included within the scope of works for this project. Therefore, it was not/they have not been removed and are to remain In-situ:
• XXXX
• XXXX

It is the recommendation of Ahmad Shendi of AirSafe that the suspected ACMs mentioned above are integrated into a site Asbestos Register and the associated Asbestos Management Plan (AMP).

OR

The following (assumed) ACMs were not included within (Stage X) scope of works for this project. Therefore, it was not removed and are to remain In-situ until its removal in Stage X of the project:
• Asbestos non-friable material mentioned within the planned stage X (Class B OR A removal) scope of works of project to be removed prior to the commencement of any demolition or refurbishment works.

The above-mentioned items will be removed as part of the stage X removal works commencing in the near future. A second clearance inspection must be carried out and a certificate must be issued prior to commencement of any future planned demolition or renovation works.

OR [IF DWELLING]
It is the recommendation of Ahmad Shendi of AirSafe that the suspected ACMs mentioned above are noted and its condition monitored and maintained. [Provide recommendation if in bad condition]. Any future works to the area which is likely to disturb the asbestos must firstly get the asbestos removed by specialised asbestos removal contractors prior to commencing works.

Please see (Appendix A) for photos of the in-situ material.` }
      ]
    },
    {
      id: "s5", title: "5.0 ASBESTOS AIRBORNE FIBRE MONITORING",
      blocks: [
        { type: "sub", text: "5.1 Work in Progress Monitoring" },
        { type: "choice", key: "wipMonitoring", choiceKey: "wipChoice", dateKey: "wipDate", rows: 6,
          yesLabel: "Monitoring was carried out", noLabel: "Monitoring was NOT carried out",
          yes:
`Work In Progress Airborne Fibre Monitoring was undertaken on {DATE}.

IANZ Accredited Work in Progress Airborne Fibre Monitoring was carried out using the membrane filter method and in accordance with AirSafe’s in-house technical procedures during the removal of the ACMs listed within (Section 3.6) of this Clearance Certificate.`,
          no:
`The Client has not given approval for Clearance Airborne Fibre Monitoring to be carried out during the removal of ACMs listed within (Section 3.6). It was also viewed by AirSafe, as not being an essential component for the completion of the Clearance Inspection, and therefore, it does not constitute a part of this Clearance Certificate.` },
        { type: "sub", text: "5.2 Clearance Monitoring" },
        { type: "choice", key: "clearanceMonitoring", choiceKey: "clearanceChoice", dateKey: "clearanceDate", rows: 6,
          yesLabel: "Monitoring was carried out", noLabel: "Monitoring was NOT carried out",
          yes:
`Clearance Airborne Fibre Monitoring was undertaken on {DATE}.

IANZ Accredited Clearance Airborne Fibre Monitoring was conducted using the membrane filter method and in accordance with AirSafe’s in-house technical procedures after a visual inspection of all ACMs included within the scope of works (Section 3.6) has been completed “as far as reasonably practicable” to a satisfactory level and to an acceptable industry standard.`,
          no:
`The Client has not given approval for Clearance Airborne Fibre Monitoring to be carried out during the removal of ACMs listed within (Section 3.6). It was also viewed by AirSafe, as not being an essential component for the completion of the Clearance Inspection, and therefore, it does not constitute a part of this Clearance Certificate.` },
        { type: "sub", text: "5.3 Asbestos Airborne Fibre Monitoring Results", toggle: "afmResults" },
        { type: "text", key: "monitoringResults", rows: 4, def:
`The fibre counting analysis of all asbestos airborne fibre monitoring was completed by PROLABS at their IANZ accredited laboratory. See Appendix B for details.

The laboratory analysis results of the airborne asbestos fibre monitoring reported less than the minimum detection limit of the method, which is <0.01 f/mL (refer to PROLAB Airborne Asbestos Monitoring Report xxxxx). See Appendix B for details.` }
      ]
    },
    {
      id: "s6", title: "6.0 CLEARANCE GROUND SURFACE SOIL SAMPLING",
      blocks: [
        { type: "sub", text: "6.1 Ground/Soil Surface Sampling" },
        { type: "text", key: "soilSampling", rows: 5, def:
`[DELETE SECTION IF NOT NEEDED]
AirSafe collected (MENTION # OF SAMPLES) ground/soil surface samples from the below mentioned areas. The number and locations of the samples obtained was established by AirSafe in co-occurrence with the Client.

As per AirSafe’s in-house technical Procedures, the samples were collected from the following locations below:
• Xxx` },
        { type: "sub", text: "6.2 Ground/Soil Surface Sampling Results" },
        { type: "text", key: "soilResults", rows: 4, def:
`[DELETE SECTION IF NOT NEEDED]
The IANZ accredited laboratory PROLABS undertook all of the Ground/Soil Surface sample analysis sampled from the locations mentioned above (see Section 6.1).

The analysis of the Ground/Soil Surface sample attained a negative result for the presence of Asbestos (non-asbestos containing). Refer to (PROLAB Certificate of Analysis xxxxx). See Appendix C for details.` }
      ]
    },
    {
      id: "s7", title: "7.0 NOTES AND LIMITATIONS",
      blocks: [
        { type: "text", key: "notesLimitations", rows: 16, def:
`All inspections are conducted in a professional manner, with due diligence and proper care. However, due to the incommensurate costs of potential damages or liability in relation to the cost of our consultancy services, AirSafe is unable to guarantee that all related ACMs and its associated hazard issues have been identified and/or addressed.

This Clearance Certificate and any visual inspection mentioned are specifically limited to both visible and accessible above ground surfaces only.

This Visual Clearance Inspection and Certificate is only for visible Asbestos containing materials within the areas inspected (see Section 3.6).

Unless specified, this Clearance Certificate does not represent a thorough site survey for Asbestos and therefore does not guarantee that any debris and/or dust present in and around the inspected former Asbestos work locations (see Section 3.6 and Section 3.7) are free of Asbestos.

Due to the nature of this inspection, it is likely that Asbestos containing/suspected materials could potentially be discovered below the ground surface and/or located in areas which were inaccessible or visually obscured during the inspection. AirSafe recommends the client or any other third party to consult professional advice from a qualified asbestos assessor if any suspected asbestos containing materials are discovered. Access to the area(s) should be restricted until professional advice has been sought from a qualified assessor such as AirSafe.

The nature of any structural framing surfaces such as rough-sawn/coarse timber framing or surfaces such as irregular, porous concrete, fibrous underlay to structural framing, or any other materials with similar characteristics mentioned in (see Section 3.7) has the potential to hold on to Asbestos Containing Dust (ACD). Therefore, while considering that such surfaces have been sprayed with PVA solution and HEPA vacuumed, AirSafe cannot guarantee that all ACD has been eliminated/cleared from the above-mentioned surfaces (see Section 3.7) and thus, does not constitute a part of this Clearance Certificate.

While conducting the Visual Inspection, the client did not request any Soil/ground samples to be collected from the former ACMs inspection areas mentioned in (Section 3.6). It was also viewed by AirSafe, as not being an essential component for the completion of the Clearance Inspection. As a result, the collection and analysis of validation Soil/ground samples was not undertaken and therefore, it does not constitute a part of this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

The Visual Inspection describes the observed conditions within the areas inspected upon the completion of remediation works. The inspection is dependent upon site conditions at the time. There is a possibility that site conditions may change as a result of further site works or activities, or natural unforeseen events in the future, and therefore this Clearance Certificate must not be considered accurate beyond the time of inspection.

AirSafe accepts no responsibility or liability for the work carried out by the Licensed Asbestos Removal Contractor and the completeness of the Asbestos removal works. It is the obligation of the appointed licensed Asbestos removal contractor to ensure the safety of their work and that it is completed competently by skilled and qualified staff. Furthermore, it is also their responsibility to abide by any laws, by-laws, methods and standards to the relevant legislation and codes of practice and that they seek all necessary approvals prior to commencing work.

This Clearance Certificate is limited to visible and accessible above ground surfaces only. The ground surface areas immediately below the removal area was surrounded by dense vegetation and long grass and were not visible or accessible at the time of the visual inspection. These areas were visually obscured and therefore not included in this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

This Clearance Certificate is limited to visible and accessible areas only. As areas beneath the croft adjacent to the work area were not accessible, there were excluded from this Clearance Certificate. [DELETE IF NOT APPLICABLE OR ELABORATE ON SITUATION]

This document should not be utilized or relied upon for any purpose, unless the individual or party acknowledges on behalf of themselves and all other legal bodies they represent, the explicit acceptance and approval of the exclusions and limitations mentioned within this document.` }
      ]
    },
    {
      id: "s8", title: "8.0 RE-OCCUPATION",
      blocks: [
        { type: "text", key: "reoccupation", rows: 12, def:
`AirSafe is of the opinion that the asbestos to the scope of works specified removal work area(s)/location(s) mentioned within Section 3.6 have been removed “as far as reasonably practicable” to an acceptable industry standard. Furthermore, AirSafe is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos.

Accordingly, AirSafe is of the opinion that the area(s)/location(s) is suitable to re-occupy and for normal works to commence (Please refer to the limitations in Section 7.0 and ACM(s) remaining in-situ Section 4.3).

[IF REMOVAL IS A STAGE OF A FEW STAGES – REMOVE IF NOT REQUIRED]
Please note: It is vitally important to note that this certificate is specifically for the (stage X of X) of the scheduled asbestos removal works. No demolition or refurbishment can take place prior to the successful completion of the entire asbestos removal. The property must first be fully decontaminated from all the asbestos mentioned within the building materials asbestos survey, ARCP, and the WorkSafe notifications. Please see (Section 4.3) which mentions the Asbestos Contaminated Materials (ACM) remaining that must be removed as part of stage 2 prior to commencement of any demolition and/ or refurbishment works.

“As far as reasonably practicable”, the defined area/s of former ACMs (see Section 3.6) have been visually inspected (including within one metre of accessible surrounding space) and are considered to be free of visible residual/remnant ACM debris.

“As far as reasonably practicable”, the visible and accessible waste and transit routes have been inspected and no visible asbestos debris was found.

All of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.

While AirSafe carries out the work to the best of our ability, AirSafe shall have no liability to the Client and/or other associated third parties whatsoever for any loss, damage or expenses arising out of the performance or non-performance of the service.` },
        { type: "sub", text: "Clearance Certificate Issued by and Assessors License Number" },
        { type: "sigtext", key: "issuedBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" },
        { type: "sub", text: "Clearance Inspection Undertaken by and Assessors License Number" },
        { type: "sigtext", key: "undertakenBy", rows: 3, def: "Ahmad Shendi\nLicensed Assessor - AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" }
      ]
    },
    { id: "appA", title: "APPENDIX A — Photographs", photos: true, blocks: [] },
    { id: "appB", title: "APPENDIX B — Airborne Fibre Monitoring Reports", photos: true, attachments: true, blocks: [] },
    { id: "appC", title: "APPENDIX C — Certificate of Analysis", photos: true, attachments: true, blocks: [] },
    { id: "appD", title: "APPENDIX D — Site Layout and Enclosure Diagram (ARCP Extract)", photos: true, attachments: true, blocks: [] }
  ]
};

/* =========================================================================
   FAILED CLEARANCE INSPECTION RECORD
   ========================================================================= */
const TPL_FAILED = {
  id: "failed",
  family: "record",
  tileName: "Failed Clearance Inspection Record",
  shortName: "Failed Clearance Inspection Record",
  subtitle: "Failed Clearance Record",
  docTitle: "ASBESTOS FAILED CLEARANCE INSPECTION RECORD",
  fileLabel: "Failed_Clearance_Inspection_Record",
  accent: "#2563ab",
  cover: { fields: COMMON_COVER(false, false), reportFields: ["dateOfIssue"] },
  sections: [
    {
      id: "s1", title: "1.0 INTRODUCTION",
      blocks: [
        { type: "text", key: "introduction", rows: 4, def:
`This Failed Clearance Inspection Record has been prepared by AirSafe Ltd following a clearance inspection undertaken at the site detailed in Section 3.0 of this report.

The purpose of this inspection was to determine whether the asbestos removal works had been completed in accordance with the Health and Safety at Work (Asbestos) Regulations 2016, the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016), and current WorkSafe New Zealand guidance.` }
      ]
    },
    {
      id: "s2", title: "2.0 SUMMARY",
      blocks: [
        { type: "text", key: "summary", rows: 5, def:
`A clearance inspection was undertaken to assess whether the asbestos removal works met the required clearance criteria.

Based on the findings outlined in this report, clearance has NOT been achieved.

As far as can be determined from the inspection, the asbestos removal area may pose a risk to health and safety from exposure to asbestos and is therefore not suitable for reoccupation or further works at this time.` },
        { type: "field", key: "determination", label: "Clearance Determination", fieldType: "select",
          options: ["Clearance NOT achieved – remedial works required", "Clearance achieved"],
          def: "Clearance NOT achieved – remedial works required" },
        { type: "text", key: "determinationNote", rows: 1, def:
`This determination is based on the inspection findings detailed within this report.` }
      ]
    },
    {
      id: "s3", title: "3.0 SITE AND SCOPE DETAILS",
      blocks: [
        { type: "sub", text: "Client Information" },
        ...CLIENT_INFO_BLOCKS,
        { type: "sub", text: "3.1 Date and Time of Inspection" },
        { type: "fieldpair", keys: ["inspDate", "inspTime"], labels: ["Date", "Time"], types: ["date", "time"] },
        { type: "field", key: "siteAddress3", label: "3.2 Site Address" },
        { type: "field", key: "supervisor", label: "3.3 Licensed Asbestos Removal Company Supervisor Name and Permit Number" },
        { type: "field", key: "removalCompany", label: "3.4 Licensed Asbestos Removal Company Name and Permit Number" },
        { type: "sub", text: "3.5 Asbestos Removal Location" },
        { type: "text", key: "removalLocation", rows: 2, def: "" },
        { type: "sub", text: "3.6 Scope of Works" },
        { type: "text", key: "scopeOfWorks", rows: 5, def:
`The list of removed Friable/non-friable Asbestos Containing Materials (ACMs):
• xxxx
• xxxx
• xxxx` },
        { type: "sub", text: "3.7 Specific Areas Inspected" },
        { type: "text", key: "areasInspected", rows: 5, def:
`The inspection of specified Asbestos removal work areas (post removal of ACMs):
• xxxx
• xxxx
• xxxx` }
      ]
    },
    {
      id: "s4", title: "4.0 INSPECTION DETAILS",
      blocks: [
        { type: "text", key: "inspectionDetails", rows: 4, def:
`Upon completion of asbestos removal activities, a visual clearance inspection was undertaken by AirSafe Ltd.

The inspection was limited to visible and accessible areas only.

The Asbestos Removal Control Plan (ARCP), WorkSafe Notification, and associated site documentation were reviewed prior to and during the inspection to confirm the scope of works and defined work areas.` }
      ]
    },
    {
      id: "s5", title: "5.0 FINDINGS",
      blocks: [
        { type: "text", key: "findingsIntro", rows: 1, def: "The following observations were recorded during the clearance inspection:" },
        { type: "table", key: "t51", yesBad: true, title: "5.1 Visual Inspection Findings", itemHeader: "Observation", verHeader: "Yes / No", items: [
          "Residual asbestos debris observed", "Incomplete removal of ACMs identified", "Contamination of work area observed",
          "Contamination of surrounding / transit areas identified", "Work area not adequately cleaned" ] },
        { type: "table", key: "t52", title: "5.2 Clearance Airborne Fibre Monitoring (if applicable)", itemHeader: "Observation", verHeader: "Yes / No", items: [
          "Clearance airborne fibre monitoring undertaken (following surface disturbance testing)" ] },
        { type: "picklist", key: "monitoringStatements", pickKey: "monStatementsPick", plain: true, defaultMask: "100", syncTable: { key: "t52", row: 0, yesFrom: [1, 2] }, rows: 5,
          options: [
            "Clearance airborne fibre monitoring and surface disturbance testing were not undertaken as this was a non-friable (Class B) asbestos removal project and was not considered necessary.",
            "Clearance airborne fibre monitoring was undertaken following surface disturbance testing as an additional health and safety precaution measure.",
            "The laboratory analysis results of the airborne asbestos fibre monitoring, conducted using the membrane filter method in accordance with NOHSC:3003 (2005) and following WorkSafe New Zealand guidance, reported airborne fibre concentrations exceeding the trace level of 0.01 f/mL. As a result, the area does not meet the required health and safety clearance standards (refer to PROLAB Airborne Asbestos Monitoring Report in Appendix B)."
          ] },
        { type: "sub", text: "5.3 Additional Comments", toggle: "additionalComments" },
        { type: "text", key: "additionalComments", rows: 5, def:
`Provide specific details of failed areas, including locations and extent of contamination:
• [INSERT DETAILS]
• [INSERT DETAILS]

Refer to Appendix A for photographic evidence.` }
      ]
    },
    {
      id: "s6", title: "6.0 REASON FOR FAILED CLEARANCE",
      blocks: [
        { type: "text", key: "failReason", rows: 4, def:
`Based on the findings detailed in Section 5.0, the asbestos removal works do not meet the required clearance criteria.

Visible asbestos debris, contamination, and/or incomplete removal of ACMs remain within the inspected areas.

As a result, the asbestos removal area does not meet the requirements for clearance and may pose a risk to health and safety.` }
      ]
    },
    {
      id: "s7", title: "7.0 REQUIRED REMEDIAL ACTIONS",
      blocks: [
        { type: "picklist", key: "remedialActions", pickKey: "remedialPick", rows: 6,
          intro: "The following actions must be completed prior to any re-inspection:\n",
          options: ["Removal of all remaining ACMs", "Thorough cleaning of all affected areas", "Removal of all visible asbestos debris", "Decontamination of surrounding and transit areas", "Any additional remedial actions as required"] }
      ]
    },
    {
      id: "s8", title: "8.0 RE-INSPECTION REQUIREMENT",
      blocks: [
        { type: "text", key: "reinspection", rows: 3, def:
`A further clearance inspection must be undertaken by a licensed asbestos assessor following completion of all remedial works.

No reoccupation, demolition, or refurbishment works are to be undertaken until clearance has been successfully achieved.` }
      ]
    },
    {
      id: "s9", title: "9.0 ASSESSOR'S DECLARATION",
      blocks: [
        { type: "text", key: "declaration", rows: 3, def:
`It is the opinion of the AirSafe assessor that clearance has NOT been achieved.

The asbestos removal area is not suitable for reoccupation or further works, and may pose a risk to health and safety from exposure to asbestos.` }
      ]
    },
    {
      id: "s10", title: "10.0 ASSESSOR DETAILS",
      blocks: [
        { type: "sub", text: "Failed Clearance Inspection Issued by and Assessor's Licence Number" },
        { type: "sigtext", key: "issuedBy", rows: 3, def: "Ahmad Shendi\nLicensed Asbestos Assessor – AA17040065\nBSc, PGDipSci (EnvMan), MSc (Hons)" }
      ]
    },
    { id: "appA", title: "APPENDIX A — Photographs", photos: true, blocks: [] },
    { id: "appB", title: "APPENDIX B — Airborne Fibre Monitoring Reports", photos: true, attachments: true, blocks: [] },
    { id: "appC", title: "APPENDIX C — Site Layout and Enclosure Diagram (ARCP Extract)", photos: true, attachments: true, blocks: [] }
  ]
};

/* =========================================================================
   MOBILE DCU CLEARANCE REPORT
   ========================================================================= */
const TPL_DCU = {
  id: "dcu",
  family: "record",
  tileName: "Mobile DCU Clearance Report",
  shortName: "Mobile DCU Clearance Certificate",
  subtitle: "Mobile DCU Clearance",
  docTitle: "MOBILE DCU ASBESTOS CLEARANCE CERTIFICATE",
  fileLabel: "Mobile_DCU_Clearance_Certificate",
  accent: "#2563ab",
  cover: { fields: COMMON_COVER(true, true), reportFields: ["dateOfIssue", "workOrder", "arcpReviewed"] },
  sections: [
    {
      id: "s1", title: "1.0 CERTIFICATE SUMMARY",
      blocks: [
        { type: "sub", text: "1.1 Summary" },
        { type: "text", key: "summary", rows: 8, def:
`This DCU Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the Decontamination Unit (DCU) detailed within this report has undergone clearance inspection in accordance with WorkSafe New Zealand guidance.

Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that, as far as can be determined from the clearance inspection, the DCU does not pose a risk to health and safety from exposure to asbestos and is suitable for reuse.

OR (FAILED VERSION – KEEP THIS OPTION)
This DCU Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the Decontamination Unit (DCU) detailed within this report has NOT achieved clearance.

Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that, as far as can be determined from the clearance inspection, the DCU may pose a risk to health and safety from exposure to asbestos and is not suitable for reuse.

Please note; all of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.` }
      ]
    },
    { id: "s2", title: "2.0 CLIENT INFORMATION", blocks: CLIENT_INFO_BLOCKS },
    {
      id: "s3", title: "3.0 REMOVAL INFORMATION",
      blocks: [
        { type: "sub", text: "3.1 Date and Time of Inspection" },
        { type: "fieldpair", keys: ["inspDate", "inspTime"], labels: ["Date", "Time"], types: ["date", "time"] },
        { type: "sub", text: "3.2 Mobile DCU Details" },
        { type: "field", key: "dcuDescription", label: "DCU Description" },
        { type: "field", key: "dcuManufacturer", label: "Manufacturer" },
        { type: "field", key: "dcuSerial", label: "Serial Number" },
        { type: "field", key: "dcuRegistration", label: "Registration (if applicable)" },
        { type: "field", key: "supervisor", label: "3.3 Licensed Asbestos Removal Company Supervisor Name and Permit Number" },
        { type: "field", key: "removalCompany", label: "3.4 Licensed Asbestos Removal Company Name and Permit Number" },
        { type: "sub", text: "3.5 Mobile DCU Location at Time of Inspection" },
        { type: "text", key: "dcuLocation", rows: 2, def: "" }
      ]
    },
    {
      id: "s4", title: "4.0 VISUAL CLEARANCE INSPECTION",
      blocks: [
        { type: "sub", text: "4.1 Inspection Details" },
        { type: "text", key: "inspectionDetails", rows: 5, def:
`Upon completion of asbestos removal works, a clearance inspection of the Mobile Decontamination Unit (DCU) was undertaken by AirSafe.

All works were undertaken in accordance with:
• Health and Safety at Work (Asbestos) Regulations 2016
• Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016)
• Good Practice Guidelines for Conducting Asbestos Air Monitoring and Clearance Inspections (April 2026)` },
        { type: "sub", text: "4.2 Stage 1 – Visual Inspection" },
        { type: "text", key: "stage1Intro", rows: 2, def:
`A thorough visual inspection of the DCU was undertaken to confirm that, as far as reasonably practicable, all visible and accessible areas were free from asbestos contamination.` },
        { type: "table", key: "t42", title: "Stage 1 Checklist", itemHeader: "Observation", verHeader: "Yes / No", items: [
          "Clean end visually free from contamination", "Shower area visually free from contamination",
          "Dirty end visually free from contamination", "No visible asbestos debris present",
          "DCU free of waste materials / contaminated PPE" ] },
        { type: "text", key: "stage1Note", rows: 1, def:
`See Appendix A for attached Photographs prior and following the removal of ACMs.` },
        { type: "sub", text: "4.3 Stage 2 – Clearance Airborne Fibre Monitoring (Mobile DCU Internal Clearance)" },
        { type: "text", key: "stage2Intro", rows: 4, def:
`Clearance airborne fibre monitoring was undertaken within the DCU following surface disturbance testing.

Clearance Airborne Fibre Monitoring was undertaken on DATE.

IANZ Accredited Clearance Airborne Fibre Monitoring was conducted using the membrane filter method and in accordance with AirSafe’s in-house technical procedures after a visual inspection of the mobile DCU unit has been completed “as far as reasonably practicable” to a satisfactory level and to an acceptable industry standard.` },
        { type: "table", key: "t43", title: "Stage 2 Checklist", itemHeader: "Observation", verHeader: "Yes / No", items: [
          "DCU surfaces dry prior to testing", "Surface disturbance undertaken (brushing/sweeping)",
          "Sampling undertaken in dirty end and shower" ] },
        { type: "sub", text: "Sampling Details" },
        { type: "field", key: "numSamples", label: "Number of Samples" },
        { type: "fieldpair", keys: ["approxArea", "disturbanceTime"], labels: ["Approximate Area (m²)", "Disturbance Time (minutes)"], types: ["text", "text"] },
        { type: "field", key: "dcuResult", label: "Results — DCU Interior Sample (f/mL)" },
        { type: "choice", key: "monitoringStatement", choiceKey: "monStmtChoice", noDate: true, rows: 4,
          yesLabel: "Below detection limit (passed)", noLabel: "Above detection limit (failed)",
          yes:
`The laboratory analysis results of the airborne asbestos fibre monitoring reported less than the minimum detection limit of the method, which is <0.01 f/mL (refer to PROLAB Airborne Asbestos Monitoring Report xxxxx). See Appendix B for details.`,
          no:
`The laboratory analysis results of the airborne asbestos fibre monitoring reported above the minimum detection limit of the method, which is <0.01 f/mL (refer to PROLAB Airborne Asbestos Monitoring Report xxxxx), and therefore, does not meet clearance requirements. See Appendix B for details.` }
      ]
    },
    {
      id: "s5", defaultHidden: true, optionalLabel: "Include (failed only)", title: "5.0 REASON FOR FAILED CLEARANCE",
      blocks: [
        { type: "picklist", key: "failReason", pickKey: "failReasonPick", rows: 5,
          intro: "The DCU does not meet clearance requirements due to:",
          options: ["Presence of visible contamination", "Incomplete decontamination", "Airborne fibre concentrations exceeding the trace level"] }
      ]
    },
    {
      id: "s6", defaultHidden: true, optionalLabel: "Include (failed only)", title: "6.0 REQUIRED REMEDIAL ACTIONS",
      blocks: [
        { type: "picklist", key: "remedialActions", pickKey: "remedialPick", rows: 4, intro: "",
          options: ["Further cleaning of all internal DCU surfaces", "Removal of all visible contamination", "Re-testing following remediation"] }
      ]
    },
    {
      id: "s7", title: "7.0 NOTES AND LIMITATIONS",
      blocks: [
        { type: "text", key: "notesLimitations", rows: 14, def:
`All inspections are conducted in a professional manner, with due diligence and proper care. However, due to the disproportionate costs of potential damages or liability in relation to the cost of consultancy services, AirSafe is unable to guarantee that all related ACMs and associated hazard issues have been identified and/or addressed.

This Clearance Certificate is limited to a visual inspection of the Mobile Decontamination Unit (DCU) and applies only to visible and accessible areas within the clean end, shower area, and dirty end at the time of inspection.

This Visual Clearance Inspection relates only to the condition of the DCU at the time of inspection and does not constitute a full asbestos survey.

This inspection does not include intrusive investigation or dismantling of the DCU, and does not assess internal components such as wall cavities, service ducts, plumbing connections, or filtration systems unless otherwise specified.

The inspection reflects the condition of the DCU at the time it was assessed. AirSafe accepts no responsibility for any contamination that may occur after the inspection as a result of ongoing or future use.

The visual inspection describes the observed conditions within the areas inspected at the time of assessment. There is a possibility that conditions may change due to further use or activities, and therefore this Clearance Certificate must not be considered accurate beyond the time of inspection.

AirSafe accepts no responsibility or liability for the work carried out by the Licensed Asbestos Removal Contractor, including the cleaning, operation, and maintenance of the DCU.

The inspection does not verify the effectiveness or performance of filtration systems, airflow, or pressure differentials within the DCU.

It is the obligation of the Licensed Asbestos Removal Contractor to ensure the safety of their work and that the DCU is maintained in a clean and serviceable condition in accordance with relevant legislation, guidelines, and approved procedures.

This document should not be utilized or relied upon for any purpose unless the recipient acknowledges and accepts the exclusions and limitations outlined within this document.` }
      ]
    },
    {
      id: "s8", title: "8.0 MOBILE DCU CLEARANCE DECLARATION",
      blocks: [
        { type: "field", key: "declaration", label: "Declaration", fieldType: "select",
          options: ["CLEARED for reuse", "NOT CLEARED for reuse"], def: "CLEARED for reuse" },
        { type: "text", key: "declarationNote", rows: 5, def:
`AirSafe is of the opinion that the DCU has been inspected and assessed as far as reasonably practicable.

The inspection is limited to visible and accessible areas only, and based on conditions at the time of inspection.

All of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.

While AirSafe carries out the work to the best of our ability, AirSafe shall have no liability to the Client and/or other associated third parties whatsoever for any loss, damage or expenses arising out of the performance or non-performance of the service.` },
        ...SIGNATURE_BLOCKS
      ]
    },
    { id: "appA", title: "APPENDIX A — Photographs", photos: true, blocks: [] },
    { id: "appB", title: "APPENDIX B — Airborne Fibre Monitoring Reports", photos: true, attachments: true, blocks: [] }
  ]
};


/* =========================================================================
   CLASS B (UNLICENSED, UNDER 10 m2) CLEARANCE CERTIFICATE
   Built from the Class B certificate: same cover, look, flow rules and appendices,
   with the wording of the AirSafe <10 m2 unlicensed removal template.
   ========================================================================= */
const TPL_CLASS_BU = (() => {
  const t = JSON.parse(JSON.stringify(TPL_CLASS_B));
  const sec = id => t.sections.find(s => s.id === id);
  const blk = (s, key) => s.blocks.find(b => b.key === key);
  Object.assign(t, {
    id: "classBU",
    tileName: "Clearance Certificate — Class B Unlicensed (<10m²)",
    shortName: "Class B Unlicensed Clearance Certificate",
    subtitle: "ACC 2026 — Class B Unlicensed under 10m²",
    docTitle: "ASBESTOS CLEARANCE CERTIFICATE",
    fileLabel: "Asbestos_Clearance_Certificate_ClassB_Unlicensed"
  });
  t.cover = { fields: COMMON_COVER(true, true), reportFields: ["dateOfIssue", "workOrder"] };
  const UNLIC = "N/A – unlicensed removal under 10m²";

  /* 1.0 ARCP and WorkSafe Notification reviewed + 1.1 summary */
  const s1 = sec("s1");
  s1.title = "1.0 ARCP AND WORKSAFE NOTIFICATION REVIEWED";
  s1.blocks = [
    { type: "text", key: "unlicNote", rows: 3, def: "[IMPORTANT NOTE: This removal involved less than 10 m² of non-friable asbestos-containing material. As such, the work did not require notification to WorkSafe New Zealand or a licensed Asbestos Removal Control Plan (ARCP) under the Health and Safety at Work (Asbestos) Regulations 2016.]" },
    { type: "table", key: "t10", title: "Documentation reviewed", itemHeader: "Documentation", verHeader: "Yes / No / N/A",
      items: ["Asbestos Removal Control Plan (ARCP)", "WorkSafe Notification", "Scope of Works/ Work Plan"],
      verified: ["N/A", "N/A", "Yes"],
      comments: ["Not required for <10m² non-friable removal", "Not required for <10m² non-friable removal", "Confirmed via client instruction and site walkover"] },
    { type: "sub", text: "1.1 Summary" },
    { type: "text", key: "summary", rows: 12, def:
`This Clearance Certificate certifies that, in the opinion of Ahmad Shendi (Licence No. AA17040065) of AirSafe Ltd, the following location is fit for re-occupation. Furthermore, Ahmad Shendi of AirSafe Ltd is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos. Relevant documentation (including ARCP where applicable, WorkSafe Notification where applicable, and/or the contractor's scope of works) was reviewed to confirm the materials and areas to be inspected.

Please note; it is vitally important to note that this certificate is specifically for the scope of works (NAME AREA AND ITEMS) removal as defined in Section 3.6 of this report. This certificate does not cover, and should not be interpreted as a clearance for, any other areas or materials elsewhere on the property.

[IF IN-SITU ITEMS PRESENT] Strongly suspected asbestos [state type, e.g., fibre cement sheet] located [state exact location, e.g., directly adjacent to the deck on the exterior wall] was not included within the scope of works and therefore remains in-situ. Refer to Section 4.3 for details and recommendations. Any future works that may disturb this material must be undertaken by a competent person. If the material is non-friable (Class B) and exceeds 10m², or if the material is friable (Class A) in any quantity, a licensed asbestos removal contractor will be required.

Please note; all of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.` }
  ];

  /* 3.0 removal information */
  const s3 = sec("s3");
  const f33 = blk(s3, "supervisor"), f34 = blk(s3, "removalCompany");
  f33.label = "3.3 Asbestos Removal Company Supervisor Name (and Permit Number if licensed)"; f33.def = UNLIC;
  f34.label = "3.4 Asbestos Removal Company Name (and Permit Number if licensed)"; f34.def = UNLIC;
  blk(s3, "scopeOfWorks").def =
`[NOTE: The following removals were <10m² in total area and were undertaken as unlicensed asbestos removal works.]

The list of removed non-friable Asbestos Containing Materials (ACMs):
• xxxx
• xxxx
• xxxx

Total quantity removed: `;

  /* 4.0 visual clearance inspection */
  const s4 = sec("s4");
  blk(s4, "inspectionDetails").def =
`Following the completion of all asbestos removal activities (see Section 3.6 of this Clearance Certificate for details), AirSafe conducted a visual clearance inspection of the defined work area(s). The inspection was carried out with reference to the Health and Safety at Work (Asbestos) Regulations 2016, the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016), and current WorkSafe New Zealand guidance.

[NOTE: For this <10m² non-friable removal, no ARCP or WorkSafe Notification was required. The scope of works was confirmed via client instruction and visual site identification prior to and during the clearance inspection.]`;
  blk(s4, "overview").def =
`It is the opinion of the AirSafe assessor that, based on a visual clearance inspection undertaken as far as reasonably practicable, the ACMs as mentioned in the Clearance Certificate (Section 3.6) have been removed to an acceptable industry standard. As far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos.

"As far as reasonably practicable", the defined area/s of prior ACMs (see Section 3.6) have been visually inspected (including within one metre of visible and accessible surrounding area) and are considered to be free of visible residual/remnant ACM debris.

See Appendix A for attached Photographs prior and following the removal of ACMs.`;
  const t421 = blk(s4, "t421");
  t421.items = ["WorkSafe Notification Viewed (if applicable)", "ARCP Viewed (if applicable)", "Site Layout Diagram Accurate",
    "Scope Matches Works Undertaken", "Removal Area Clearly Defined", "Waste/Transit Routes Identified"];
  t421.verified = ["N/A", "N/A", "Yes", "Yes", "Yes", "Yes"];
  t421.comments = ["Not required for <10m²", "Not required for <10m²", "Confirmed via client instruction", "", "", ""];
  const i43 = s4.blocks.findIndex(b => b.type === "sub" && /4\.3/.test(b.text));
  s4.blocks[i43].toggle = "acmsRemaining";   // switch the whole 4.3 box off, as in Class B
  s4.blocks.splice(i43 + 1, 1, { type: "choice", key: "acmsRemaining", choiceKey: "acmsChoice", noDate: true, rows: 10,
    yesLabel: "No in-situ ACMs observed", noLabel: "In-situ ACM next to the work area",
    yes: "No additional in-situ asbestos-containing materials were identified as part of this limited-scope clearance inspection. This clearance inspection was restricted to the specific removal areas defined in Section 3.6. A full building asbestos survey was not undertaken as part of this scope of works.",
    no:
`The following (presumed) ACM(s) were not included within the scope of works for this project and therefore remain in-situ:

• [e.g., Presumed fibre cement cladding located on the exterior wall directly adjacent to the removed deck]

It is the recommendation of Ahmad Shendi of AirSafe that the suspected/presumed ACMs mentioned above are noted in a site Asbestos Register and (if applicable) integrated into an associated Asbestos Management Plan (AMP) or monitored and maintained in good condition. Any future works likely to disturb these materials must be undertaken by a competent person. If the material is non-friable (Class B) and exceeds 10m², or if the material is friable (Class A) in any quantity, a licensed asbestos removal contractor will be required.

Please see (Appendix A) for photos of the in-situ material.` });

  /* 5.0 monitoring: the "not requested" wording for <10m² */
  const s5 = sec("s5");
  blk(s5, "wipMonitoring").no = "Work In Progress Airborne Fibre Monitoring was not requested by the client for this scope of works. It was viewed by AirSafe as not being an essential component for the completion of the clearance inspection for this <10m² non-friable removal. Therefore, it does not constitute a part of this Clearance Certificate.";
  blk(s5, "clearanceMonitoring").no = "Clearance Airborne Fibre Monitoring was not requested by the client for this scope of works. It was viewed by AirSafe as not being an essential component for the completion of the clearance inspection for this <10m² non-friable removal. Therefore, it does not constitute a part of this Clearance Certificate.";

  /* no soil-sampling section in this template: Notes becomes 6.0, Re-occupation 7.0 */
  t.sections = t.sections.filter(s => s.id !== "s6");
  const s7 = sec("s7"); s7.id = "s6"; s7.title = "6.0 NOTES AND LIMITATIONS"; s7.splitFirst = true;   // starts under 5.3 only if its heading and the first few paragraphs fit
  blk(s7, "notesLimitations").def = ["All inspections are conducted in a professional manner, with due diligence and proper care. However, due to the incommensurate costs of potential damages or liability in relation to the cost of our consultancy services, AirSafe is unable to guarantee that all related ACMs and its associated hazard issues have been identified and/or addressed.",
    "This Clearance Certificate and any visual inspection mentioned are specifically limited to both visible and accessible above ground surfaces only.",
    "This Visual Clearance Inspection and Certificate is only for visible Asbestos containing materials within the areas inspected (see Section 3.6).",
    "Unless specified, this Clearance Certificate does not represent a thorough site survey for Asbestos and therefore does not guarantee that any debris and/or dust present in and around the inspected former Asbestos work locations (see Section 3.6 and Section 3.7) are free of Asbestos.",
    "Due to the nature of this inspection, it is likely that Asbestos containing/suspected materials could potentially be discovered below the ground surface and/or located in areas which were inaccessible or visually obscured during the inspection. AirSafe recommends the client or any other third party to consult professional advice from a qualified asbestos assessor if any suspected asbestos containing materials are discovered. Access to the area(s) should be restricted until professional advice has been sought from a qualified assessor such as AirSafe.",
    "The nature of any structural framing surfaces such as rough-sawn/coarse timber framing or surfaces such as irregular, porous concrete, fibrous underlay to structural framing, or any other materials with similar characteristics mentioned in (see Section 3.7) has the potential to hold on to Asbestos Containing Dust (ACD). Therefore, while considering that such surfaces have been sprayed with PVA solution and HEPA vacuumed, AirSafe cannot guarantee that all ACD has been eliminated/cleared from the above-mentioned surfaces (see Section 3.7) and thus, does not constitute a part of this Clearance Certificate.",
    "While conducting the Visual Inspection, the client did not request any Soil/ground samples to be collected from the former ACMs inspection areas mentioned in (Section 3.6).  It was also viewed by AirSafe, as not being an essential component for the completion of the Clearance Inspection. As a result, the collection and analysis of validation Soil/ground samples was not undertaken and therefore, it does not constitute a part of this Clearance Certificate. [DELETE HIGHLIGHTED SECTION IF NOT APPLICABLE OR ELEBORATE OF SITUATION].",
    "The Visual Inspection describes the observed conditions within the areas inspected upon the completion of remediation works. The inspection is dependent upon site conditions at the time. There is a possibility that site conditions may change as a result of further site works or activities, or natural unforeseen events in the future, and therefore this Clearance Certificate must not be considered accurate beyond the time of inspection.",
    "AirSafe accepts no responsibility or liability for the work carried out by the Asbestos Removal Contractor and the completeness of the Asbestos removal works.",
    "It is the obligation of the appointed Asbestos removal contractor to ensure the safety of their work and that it is completed competently by skilled and qualified staff. Furthermore, it is also their responsibility to abide by any laws, by-laws, methods and standards to the relevant legislation and codes of practice and that they seek all necessary approvals prior to commencing work.",
    "This Clearance Certificate is limited to visible and accessible above ground surfaces only. The ground surface areas immediately below the removal area was surrounded by dense vegetation and long grass and were not visible or accessible at the time of the visual inspection. These areas were visually obscured and therefore not included in this Clearance Certificate. [DELETE HIGHLIGHTED SECTION IF NOT APPLICABLE OR ELEBORATE OF SITUATION].",
    "This Clearance Certificate is limited to visible and accessible areas only. As areas beneath the subfloor area adjacent to the work area were not accessible, they were excluded from this Clearance Certificate. [DELETE HIGHLIGHTED SECTION IF NOT APPLICABLE OR ELEBORATE OF SITUATION].",
    "This clearance inspection was undertaken for a <10m² non-friable asbestos removal, which does not require a licensed asbestos removal contractor, an Asbestos Removal Control Plan (ARCP), or notification to WorkSafe New Zealand under the Health and Safety at Work (Asbestos) Regulations 2016. This certificate is issued on that basis and should not be interpreted as a clearance for licensed asbestos removal works.",
    "This document should not be utilized or relied upon for any purpose, unless the individual or party acknowledges on behalf of themselves and all other legal bodies they represent, the explicit acceptance and approval of the exclusions and limitations mentioned within this document."].join("\n\n");
  const s8 = sec("s8"); s8.id = "s7"; s8.title = "7.0 RE-OCCUPATION";
  blk(s8, "reoccupation").def = ["AirSafe is of the opinion that, based on a visual clearance inspection undertaken as far as reasonably practicable, the asbestos to the scope of works specified removal work area(s)/location(s) mentioned within Section 3.6 have been removed to an acceptable industry standard. Furthermore, AirSafe is of the opinion that as far as can be determined from the clearance inspection, the asbestos removal area does not pose a risk to health and safety from exposure to asbestos. Accordingly, AirSafe is of the opinion that the area(s)/location(s) is suitable to re-occupy and for normal works to commence (Please refer to the limitations in Section 6.0 and ACM(s) remaining in-situ Section 4.3).",
    "“As far as reasonably practicable”, the defined area/s of former ACMs (see Section 3.6) have been visually inspected (including within one metre of accessible surrounding space) and are considered to be free of visible residual/remnant ACM debris.",
    "“As far as reasonably practicable”, the visible and accessible waste and transit routes have been inspected and no visible asbestos debris was found.",
    "All of AirSafe’s document(s) and/or information, including Clearance Inspection Certificates and reports, cannot be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be used by any third party as a basis for future decision-making.",
    "While AirSafe carries out the work to the best of our ability, AirSafe shall have no liability to the Client and/or other associated third parties whatsoever for any loss, damage or expenses arising out of the performance or non-performance of the service."].join("\n\n");
  return t;
})();


/* =========================================================================
   ENCLOSURE TEST (SMOKE TEST) CERTIFICATE
   ========================================================================= */
const TPL_ENCLOSURE = {
  id: "enclosure",
  family: "record",
  layout: "enclosure",          // own one-form layout (same look as the original Word certificate), not the report layout
  tileName: "Enclosure Test Certificate",
  shortName: "Enclosure Test Certificate",
  subtitle: "Smoke test of the enclosure",
  docTitle: "Enclosure Test Certificate",
  fileLabel: "Enclosure_Test_Certificate",
  accent: "#2563ab",
  cover: {
    fields: [
      { key: "siteAddress", label: "Site Address", type: "text" },
      { key: "reportNo", label: "Reference", type: "text", def: "AS-XXXXX.XXX" },
      { key: "dateOfIssue", label: "Published date", type: "date" }
    ],
    reportFields: ["dateOfIssue"]
  },
  sections: [
    {
      id: "s1", title: "PROJECT DETAILS",
      blocks: [
        { type: "field", key: "projectNumber", label: "Project Number" },
        { type: "field", key: "client", label: "Client" },
        { type: "field", key: "clientContact", label: "Client Contact" },
        { type: "field", key: "removalContractor", label: "Removal Contractor" },
        { type: "field", key: "supervisor", label: "Supervisor" },
        { type: "field", key: "workArea", label: "Work Area" },
        { type: "field", key: "smokeTime", label: "Time of Smoke Test", fieldType: "time" }
      ]
    },
    {
      id: "s2", title: "CHECKLIST",
      blocks: [
        { type: "table", key: "t20", title: "Visual Inspection", itemHeader: "Visual Inspection", verHeader: "Yes / No",
          items: [
            "Completed a visual inspection to verify the integrity of the enclosure construction and confirm the materials are suitable for the intended work.",
            "Ensured that the smoke/fire detection system has been successfully isolated.",
            "Confirmed that a suitably sized three-stage airlock was securely fitted to the enclosure.",
            "Confirmed that the Negative Pressure Unit (NPU) was shut down before smoke was introduced.",
            "Visually inspected and confirmed that the enclosure is adequately filled with smoke.",
            "Conducted a thorough visual inspection of adjacent areas, voids, and floors (where accessible) to check for any smoke leaks.",
            "Observed and confirmed the effective containment of smoke within the enclosure.",
            "Verified that the Negative Pressure Unit(s) were restarted once the leak check was finished.",
            "Confirmed that all smoke was cleared from the enclosure within 7.5 minutes, achieving the required eight air changes per hour (as per HSG 247, paragraph 6.47).",
            "Documented the time taken to clear the enclosure of smoke." ],
          verified: ["Yes", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes", "Yes", ""] },
        { type: "sub", text: "Comments" },
        { type: "text", key: "comments", rows: 3, def: "N/A" }
      ]
    },
    {
      id: "s3", title: "RESULT OF SMOKE TEST",
      blocks: [
        { type: "field", key: "smokeResult", label: "Result of Smoke Test", fieldType: "select", options: ["PASSED", "FAILED"], def: "PASSED" }
      ]
    },
    {
      id: "s4", title: "SIGN-OFF",
      blocks: [
        { type: "sub", text: "Assessor and Assessor License Number" },
        { type: "sigtext", key: "assessorSign", rows: 2, def: "Ahmad Shendi\nAA17040065" },
        { type: "field", key: "signDate", label: "Date", fieldType: "date" }
      ]
    }
  ]
};

const ACM_TEXT = {"regs": "The Health and Safety at Work (Asbestos) Regulations 2016 require an up-to-date Asbestos Management Plan for a workplace where asbestos or asbestos-containing material (ACM) is identified, or is likely to be present.\n\nA Person Conducting a Business or Undertaking (PCBU) with management or control of the workplace must ensure that a written plan is prepared. The regulations specify what information must be in the plan.\n\nNote: A separate demolition and refurbishment survey is required to identify asbestos before demolition or refurbishment is carried out at a workplace.", "exec": "The information in this report is based on AirSafe’s previous involvement with the site (refer to AirSafe Report No. xxxxx) dated xxxxx.\n\nThe survey was conducted on the (name Building), which is situated on the North/East/South/West East side of xxxxx\n\nThe extent of asbestos building materials on the site is considered to be low/medium/high. The risk associated with these asbestos materials is generally considered to be low providing that appropriate precautions are taken.\n\nNo access was available to some areas at the time of the inspection. Inaccessible areas are outlined in Section 10 of this report.\n\nThe occurrences of asbestos building materials are listed in the Asbestos Materials Register for the site (refer to Appendix B – Section 4.1). Appropriate recommendations are explained and presented in tabular form in the Asbestos Materials Management Plan (refer to Section 12).", "scope": "AirSafe Environmental Solutions Limited was engaged by [Client Name] to prepare this Asbestos Management Plan (AMP) for [Site Address] to assist [Company Name] with their responsibility and general duties under the Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the asbestos regulations) for ‘persons conducting a business or undertaking’ (PCBU) to ensure, “as far as is reasonably practicable”, that the workplace is without risks to the health and safety of any person.\n\nFor the purposes of [Client’s Name] management of asbestos, the definition of the ‘workplace’ in this Plan relates to [Company Name] operated areas and [Company Name] owned buildings and structures. This Plan is not intended to address the potential presence of asbestos associated with the operation of a tenant’s activity. This will need to be addressed separately by the individual tenant.\n\nThe AMP has been developed to assist [Client Name] to comply with their legal obligation to identify and manage asbestos in the workplace, lists the actions and documents the procedures in place to implement within (Site Address/Building) in order to minimise the human related health risks associated with the exposure of Asbestos and Asbestos Containing Materials (ACMs) in accordance with the Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the Asbestos Regulations).\n\nThis AMP provides information on managing the in-situ asbestos in building materials and provides the implemented control procedures to reduce the risk of exposure to asbestos in the workplace. This AMP also provides the procedures to remove or disturb asbestos containing materials (ACM) within (Company’s) owned structures of buildings.\n\nWhile this AMP relates to buildings and above ground structures within [Client Name] owned properties, it should be noted that it does not address ground contamination issues (including asbestos in soil) associated with soil disturbance activities for [Client’s Name sites]. Therefore [Client Name] should contact a contaminated land specialist to investigate any potential soil contamination issues as per the NES² and BRANS guidelines.\n\nThis AMP is limited to the identification and management of ACM within the building’s/Areas surveyed and is not intended to report on other hazards that possibly could be present at a workplace, such as electrical and height risks. AirSafe advices that those risks are also identified and managed. Any contractors undertaking work will need to create their own site specific health and safety management plan in accordance with all necessary Health and Safety at Work Act 2015 and the [Client’s name] health and safety procedures and protocols.", "limits": "This report has been prepared by AirSafe Environmental Solutions Limited for the benefit of [the Client] and no other stakeholder, party, organization or individual. AirSafe accepts no responsibility and will not be held liable to any third parties, other person, or organization in relation to any matter dealt with or conclusions stated in the report, Or for any damage or loss suffered by any other organization or individual arising from conclusions or issues communicated in the report (including without limitation matters emerging from any omission or negligent act of AirSafe as well as any other damages or loss suffered by any other organization relying upon the matters discussed or conclusions expressed in the report). Thus, other parties must not depend upon the report or the accuracy or completeness of any conclusions and should make their own enquiries and obtain independent advice in relation to such matters.\n\nThe information provided by AirSafe within this report has been based on the interpretation of data and statements made by the client or its representatives which has been accepted in good faith as being valid and accurate. It was beyond the scope of this engagement to authenticate the accuracy of the information provided. AirSafe disclaims any accountability to the Client and others in regards to any matters outside the agreed scope of the work. To the extent of AirSafe’s knowledge, the facts and information defined in this report fairly represent the results and conclusions obtained at the time of formulating this report.\n\nIncluded within the limitations enforced by the scope of services, this report has been prepared in a professional manner using a reasonable degree of skill, diligence and care while taking into account the resources and timescale designated to it by agreement with the Client. No other warranties or guarantees are implied or expressed, is made.\n\nTo get the overall idea, this report must be viewed in its entirety including its appendices and attachments. This report must not be interpreted in sections, and no one section or part of a section should be considered as giving the overall idea of this report. Nothing enclosed within this report may be considered to modify or amend guidelines as laid down under the requirements of the national legislation or standard.\n\nWe trust this information meets with your requirements, nonetheless should you have any further questions with respect to this matter, please do not hesitate to contact us.", "statutory": "It is important that all [Client’s Staff]/contractors/Tenants are familiar with and operate in accordance to the regulatory requirements and codes of practice that apply to the identification and management of asbestos materials in the workplace in New Zealand. The most important of these are:\n• Health and Safety at Work Act 2015\n• Use, handling, removal and disposal of asbestos - Health and Safety at Work (Asbestos) Regulations 2016\n• Code of Practice for the Management and Removal of Asbestos (November 2016)\n• WorkSafe Good Practice Guidelines: Conducting asbestos surveys – Guidance for asbestos surveyors (April 2026)\n• Disposal of asbestos materials will also be regulated by the Resource Management Act (RMA) 1991\n• Asbestos in soils is subject to the National Environmental Standard for Assessing and Managing Contaminants in Soil to Protect Human Health (NESCS)\n\nIt is vitally important that everyone involved with projects for the building’s/structures within this AMP are familiar with and operate in accordance with the above regulations.", "background": "Asbestos is a naturally occurring microscopic mineral fibre that is so small that it can’t be seen with the naked eye. Asbestos was used in multiple building materials and other products. Building materials such as cement used asbestos fibres as an additive to enhance the properties of the material. The finished building materials were termed Asbestos Containing Materials (ACM). In the extensively large majority of cases, ACM is safe and does not pose a health risk if it is undisturbed and is in a good condition. Once the health risks were identified, its use was gradually stopped, and alternate materials used instead. However, products and appliances with asbestos are still encountered, mainly in structures built between 1940s and late 1980s.\n\nThe importation of blue and brown asbestos in its raw friable state has been banned since 1984 and of white asbestos since 1999.\n\nStructures built after 1990 are commonly less likely to contain asbestos. Moreover, as materials containing asbestos were still allowed to be brought into New Zealand up to this point, some structures built after 1990 may still contain ACMs. Asbestos was used widely by New Zealand industry because of its durability, its thermal insulating properties and ability to withstand heat, erosion and decay, as well as its water and fire resistance properties. .\n\nThe distinctive properties of asbestos made its use popular in many building materials and can exist in two distinct forms – friable (a more unstable form) and bonded (commonly quite stable). Friable forms of asbestos can be found in materials such as lagging around pipework, textiles, and textured paint. Friable asbestos is considered more unstable because of its non-bonded nature which makes it more susceptible to be disturbed particularly when dry, is in the form of powder, and can easily be crumbled, pulverized or reduced to powder by hand pressure.\n\nBonded (or stable) forms of asbestos can be found in materials such as Fibre Cement Sheeting (FCS), roofing tiles (such as super-six roofing), vinyl floor tiles and electrical switch boards.\n\nThe most commonly available types of asbestos commercially accessible to the industry have been Chrysotile (white), Crocidolite (blue) and Amosite (Brown). These asbestos types differ in physical and chemical properties however all show great characteristics of elasticity, adaptability and protection from thermal and chemical assault.\n\nThere are a number of adverse health effects associated with exposure to asbestos once disturbed. Asbestos fibres can remain in the air for many hours. If fibres are inhaled, they can cause serious health hazards which might not become apparent for years. However, If left undisturbed and in good condition, there are no airborne asbestos fibres and therefore, there is no risk to human health. The primary risk driver for asbestos exposure is via inhalation of airborne fibre. Asbestos related diseases caused from the inhalation of airborne asbestos fibres includes asbestosis (progressive and irreversible scarring of lung tissue that impairs breathing), lung cancer and mesothelioma (cancer of the linings around the lungs and abdomen).", "workplaceIntro": "If asbestos or asbestos-containing material (ACM) is identified at your workplace, a PCBU with management or control of the workplace must make sure that both the presence and the location of asbestos are clearly indicated. If the building owner and the tenant/s share management and control of the workplace, then they share the overlapping duty to prepare the Asbestos Management Plan (AMP).", "workplaceCovers": "This Asbestos Management Plan covers the management of asbestos and any asbestos-containing material (ACM) at:", "workplaceNote": "This AMP is for the asbestos management of the site at the above address only. If your organisation has other physical addresses (workplaces in a different location to the one above) you need to prepare site-specific documents for each location.", "pcbuNote": "This could be the building owner, who should know where asbestos or ACM is located in the building or structure.", "review": "Whenever the Asbestos Materials Register is reviewed, this AMP should likewise be reviewed including a critical assessment of not only all asbestos material management plans but their effectiveness as well. AirSafe recommends that the Asbestos Materials Register, including risk assessments and visual inspections of ACMs, are reviewed at least every 5 years, if not earlier if the need arises due to ACMs being removed and/or disturbed. The PCBU with management or control of the workplace must review and (if necessary) revise this Asbestos Management Plan if:\n• The plan is no longer adequate for managing the asbestos risks, for example, if new asbestos is identified or a previously inaccessible area is now accessible\n• An asbestos control measure is reviewed to ensure its effectiveness\n• Asbestos at this workplace is removed, disturbed, sealed or enclosed\n• There is a change in the condition of the asbestos material\n• A significant change is proposed for the workplace or work practices/procedures relevant to the risk assessment.\n• Five years have passed since the plan was last reviewed\n• A worker representative requests a review under regulation 14 of the Health and Safety at Work (Asbestos) Regulations 2016", "howto": "This Asbestos Materials Management Plan (AMP) for [site address] as defined in the introduction of this report outlines the management of asbestos building materials which have been identified in a previous inspection by AirSafe (refer to AirSafe Report No. XXXXXXXXXXXXX) dated [Enter Date]. In order to make effective use of this AMP, it must be read in conjunction with the above mentioned Asbestos Building Materials Management Survey Report.\n\nThe AMP has been developed to assist [Client Name] to comply with their legal obligation to identify and manage asbestos in the workplace, lists the actions and documents the procedures in place to implement within (Site Address/Building) in order to minimise the human related health risks associated with the exposure of Asbestos and Asbestos Containing Materials (ACMs) in accordance with the Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the Asbestos Regulations). The ultimate goal is for the workplace to be free of asbestos materials.\n\nIt is the responsibility of the PCBU and/or site manager to ensure that this document must be held on site at all times and is made available to any persons having a legitimate interest in it. It is a requirement that any action or work related to one of the asbestos materials listed in the Asbestos Materials Management Plan is recorded and signed off (refer to Sections 11 and 12 of this report)\n\nIt is recommended that AirSafe be consulted prior to any asbestos materials management works being undertaken in order to ensure that the works are completed to a satisfactory standard in accordance with relevant codes, standards and guidelines.\n\nAny queries regarding the interpretation and/or implementation of this Management Plan should be directed to AirSafe before work is undertaken.", "acmReg": "The following section summarises details of the actual or assumed asbestos materials (ACMs). The asbestos containing materials identified or assumed provided in this asbestos register below are based on the Asbestos Containing Building Materials Management Survey carried out by AirSafe on (day/month/year) (refer to AirSafe Report No. xxxxx).\n\nThe Asbestos Building Materials Management Survey report constitutes the current asbestos register for this site.\n\nThe Asbestos Containing Materials Register should be read in conjunction with all sections of the Asbestos Containing Building Materials Management Survey attached in (Appendix B). The survey provides further information regarding the identified or assumed asbestos materials. Further details includes photos, site plans of where the asbestos is located.\n\nDetails regarding areas of No or Limited Access are highlighted in (Section 10) of this report.\n\nThe location of the present asbestos/ACM to the personnel at this workplace will be indicated using the following methods:\n• Site Plan of ACM locations can be found in (Appendix A) and also within the Asbestos Building Materials Management Survey in (Appendix B).\n• Asbestos Hazard labels to be organised by the PCBU and placed on the ACM or to the nearest door to the ACM to identify locations on site.", "limitedIntro": "The table below highlights the areas of No or limited accessibility during the time of the building survey inspection. AirSafe recommends that expert advice is sought to sample and analyse any further containing/potentially asbestos containing building materials if discovered during further refurbishment and/or demolition of the building.", "moreover": "Moreover, and unless mentioned specifically, this survey inspection and sampling regime did not include:\n• Heights above 2.5 meters without the availability of a safe and stable platform such as a scaffold or scissor lift.\n• Areas of potentially hazardous atmospheres and confined spaces\n• Internal/External Wall(s) panelling hidden behind coatings /varnished or glazed finishes\n• Ceiling Panelling hidden behind laminations/coverings\n• Mechanical and electrical fittings and fixtures, such as moving equipment parts, live electrical backing boards, or fuses.\n• Subsurface materials underneath carpets, vinyls, concrete slabs or underneath croft to a building and the like. Please note that while in most cases vinyl material is comprised of two samples (the vinyl sheeting/ and adhesive backing) this does not necessarily mean that the adhesive is included in the analysis.\n• Surface or subsurface Inaccessible materials in network service areas and such as stormwater, waste water, septic tanks, reticulation, trenches, ducts and pits.\n• Subsurface Materials buried in landfills and soils\n• Lift shafts and Service risers (including network service access holes and cavities)\n• Non-permanent fixtures and buildings such as caravans and shipping containers.\n• Materials in area’s that cannot be safely or reasonably accessed without experienced assistance and/or supervision from a trained technician. This includes but not limited to mechanical, live electrical, heating equipment as well as air conditioning equipment including ducts and cavities It also includes materials found in special purpose facilities or materials used in factories or laboratories and are not considered a part of the normal building fabric.\n• Materials in discarded locations placed in areas which are invisible or inaccessible, or otherwise in areas one could not reasonably anticipate.", "limitedAfter": "Due to the concentration of services, limited safe access and lack of appropriate lighting, limited access was available within the Ceiling Cavity Areas, Risers and Plant Room Areas at height.\n\nThis AMP is limited to the identification and management of ACM within the building’s/Areas surveyed and is not intended to report on other hazards that possibly could be present at a workplace, such as electrical and height risks. AirSafe advices that those risks are also identified and managed. Any contractors undertaking work will need to create their own site specific health and safety management plan in accordance with all necessary Health and Safety at Work (Asbestos) Regulations 2016 and the [Client’s name] health and safety procedures and protocols.\n\nDust settled inside the appointed area(s) of investigation is commonly not sampled/commented on unless specifically requested by the client. Settled dust may contain contaminated asbestos dust (ACD) particularly if it was at some stage in the vicinity of an asbestos building material. Furthermore, other potential contaminants in the Building(s)/Area(s) inspected such as lead and PCB’s are normally outside the scope of this survey since the identification of such material would require specialised sampling and testing.", "risk": "Identifying hazards in the workplace is a legal requirement, including an assessment of the identified hazards and their potential risk of harm to health and safety. This assessment enables the identification and selection of appropriate management options. The risk assessment tool utilized in this plan is a rating algorithm which is drawn from the United Kingdom’s Health and Safety Executive, (documents HSG264 and HSG227). This rating algorithm provides a clear and objective indication of the potential asbestos risks posed in the individual structures surveyed. This approach is consistent with the material assessment and priority assessment described in WorkSafe New Zealand’s Good Practice Guidelines: Conducting asbestos surveys (April 2026).\n\nThe methodology of this rating algorithm tool plays a vital role in asbestos risk assessment. The process is focused on a weighted mix of criteria. It also enhances the constancy of assessments and provides for impartial decision making.\n\nThe risk assessment tool is divided into a material risk assessment and a priority risk assessment.\n\nThe material assessment uses a simple algorithm which considers the various properties of the Asbestos Containing Material (ACM) to generate a score which assesses the ease with which the material can release asbestos fibres if disturbed. These properties are:\n• Building product type,\n• Extent of damage/deterioration,\n• Surface type/treatment,\n• Asbestos type\n\nThe priority assessment looks at the likelihood of someone disturbing the ACM. The calculation of the priority assessment score for each identified or assumed ACM is generated using the following variables:\n• Normal occupant activity,\n• Likelihood of disturbance,\n• Human exposure potential,\n• Maintenance activity\n\nCombining the material and priority assessment scores provides a total risk assessment score between 0 and 24, which then relates to a risk category between Very Low Risk, Low, Medium and High Risk. The Assigned Score for each ACM identified is used as guidance as to what action needs to be taken regarding the material. Asbestos judged to constitute a health risk should be removed, enclosed or encapsulated by an approved asbestos contractor. However, it is important to note that each score does not particularly mean that a specific control and/or management action is required and therefore, each occurrence or ACM control would differ depending on several factors such as the future plans and usage for the building/area or room where the ACM is present.\n\nIn conformance with the HSWA (WorkSafe Approved Code of Practice for the Management and Removal of Asbestos (ACOP – November 2016), the PCBU with management or control of the workplace must first consider removal of high risk items. If removal is not considered practical then the PCBU can choose to either repair or encapsulate (e.g. paint) or enclose the ACM to mitigate deterioration to ensure that people within the workplace are not being exposed to airborne asbestos and staying within the limits of the airborne contamination standard for airborne asbestos until such time that the ACM is removed. Further details regarding the risk assessment tool can be found in Section 3 and Appendix F of the Asbestos Management Survey (Report No:) which is attached in (Appendix B)", "control": "Since the ultimate goal is for the workplace to be free of all asbestos materials, preferential consideration should be given to removing asbestos materials during renovation, refurbishment and maintenance activities etc where removal is practicable. Notwithstanding the above, asbestos materials and any workplace areas that contain or are suspected to contain asbestos must be signposted to ensure that asbestos materials are not unknowingly disturbed without the correct precautions being taken.\n\nPlease note; asbestos removal work can only be carried out by a licensed asbestos removalist who has completed certified training as required by WorkSafe.\n\nDepending on the total risk score allocated to the building/structure ACM material, The PCBU [Client] may require certain site specific controls to manage the risk to tenants/occupiers of PCBU [Client] owned buildings as a result of ACM being identified. The following controls and management options have been identified by AirSafe:\n• Deferral (i.e. leave in-situ, manage and monitor)\n• Encapsulate / seal\n• Isolate / Enclose\n• Remove\n\nThe above control and management options implemented by the PCBU will be appropriate to the level of risk identified. The following information will be used by [Client] PCBU as a guideline when deciding on the implementation of the appropriate control and management option for the management of ACM within the building/structure.\n\n• If the ACM is not in a stable condition and is friable with a high risk to health from exposure, it will be removed as soon as reasonably practicable;\n• If the ACM is in stable condition but is friable and accessible with a risk of it being disturbed, consideration will be given to its removal;\n• If removal of the ACM is not immediately practicable, short-term control measures should be implemented, such control measures include encapsulation or isolation. These measures should be implemented until removal is possible; and\n• If the ACM is non-friable (bonded) and in a stable condition but is unsealed, encapsulation may be implemented. Encapsulation is not necessarily required if the ACM is unsealed. ACM that is non-friable (bonded), stable and sealed, which is unlikely to be disturbed during normal activities, can be left in-situ, managed and monitored.\n• A table of the various control and management options as detailed in the WorkSafe’s Managing Asbestos Information is provided on Table below.\n\nThis table on the next page will be used as a guide by the Client/PCBU to help it determine the appropriate asbestos management option. The assessment will be carried out by a competent person.", "reviewIntro": "AirSafe recommends that visual inspections of ACMs are reviewed at least every 5 years (from the date of this management plan issue), if not earlier if the need arises due to ACMs being removed and/or disturbed.", "reviewAfter": "The Risk Assessment Rating is based upon the Material Assessment Algorithm in AirSafe’s Report No. [XXXX] dated [XX/XX/XXXX].", "principles": "During works on site, the below general principles of asbestos management must be followed:\n• The PCBU must take reasonable steps to identify all possible locations of ACM, inform and make available the Asbestos Management Plan to all workers on site.\n• The contractor must immediately notify the PCBU if the works onsite will involve Asbestos Containing Materials (ACM), the Tool Box Meeting information to workers must outline where asbestos may be present on site.\n• Any work dealing with asbestos must firstly have standard operating procedures or methodology approved by the permit issuer under the permit to work system.\n• The purpose of the AMP is to identify the locations of ACM’s on site, any unidentified materials found onsite must be presumed to contain asbestos unless proven otherwise through laboratory analysis and the precautions outlined within the AMP must be followed.", "resp": "The responsibilities of parties involved in the management of asbestos materials are outlined below. Please note that this is not an exhaustive list and therefore, reference to the legislation is advised, codes and standards identified in Section 4.", "r141": "Under the Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the Asbestos Regulations), the management responsibilities and workplace obligations fall upon the following four groups of people:\n• Person in Control of Business or Undertaking (PCBU).\n\n• Person with Management or Control of work places (work place PCBUs).\n\n• PCBUs Carrying out Demolition or Refurbishment Work\n\n• PCBUs carrying asbestos related work\n\nIn conformance with the Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the Asbestos Regulations)and the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016) the PCBU (Person Conducting Business or Undertaking) is obliged to comply with the requirements outlined below:\na)  Develop, Implement and regularly revise and update (where applicable) of an Asbestos Management Plan\nb)  Investigate and ensure as far as reasonably practicable, that all asbestos or ACM at the work place is identified and recorded as part of the workplace asbestos containing materials register.\nc)  Construct and maintain a register of identified and suspected asbestos containing materials, including details of the condition and location of asbestos materials, control measures and risk assessments.\nd)  Evaluate the condition of any asbestos containing materials that are discovered and the associated asbestos risks.\ne)  Create and implement measures to remove asbestos materials or minimise the risks and prevent exposure.\nf)  All assumed asbestos containing material whether visually inspected during a survey or the PCBU reasonably believes that it contains asbestos, the PCBU must assume that the material is asbestos until proven otherwise through laboratory analysis.\ng)  Any workplace areas that are Inaccessible must be assumed to contain asbestos.\nh)  Signpost and label all identified and suspected Asbestos Containing Materials.\ni)  Ensure that all workers, occupiers of the building, contractors, and visitors have knowledge regarding the presence of asbestos and have a copy of the asbestos Management Plan and is readily accessible.\n\nThe Health and Safety at Work (Asbestos) Regulations 2016 (referred to as the Asbestos Regulations)and the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016) require the full consultation, information-sharing and involvement by everyone in the workplace (including employers, workers, contractors and others) throughout the process of identifying asbestos materials, developing an Asbestos Materials Management Plan, assessing risks and developing and implementing control measures.\n\nUnder the Approved Code of Practice for the Management and Removal of Asbestos (Nov 2016) the PCBU and/or any person with control who commissions asbestos removal is responsible for the following:\n• Commissioning an asbestos demolition/refurbishment survey to be completed to establish a detailed asbestos register prior to commencement of asbestos removal works and providing the asbestos removalist with a copy of the site Asbestos Register before removal commences.\n• Make sure the asbestos removal work is carried out by a suitably licensed asbestos removalist who is licensed for that type of work and request the details of the asbestos removal licence from the asbestos removalist if such a licence is required for the removal being undertaken.\n• Nominating suitably competent person(s) to liaise with the asbestos removalist if the PCBU is unable to liaise directly.\n• Limit access to the asbestos removal area.\n• Make sure an independent licenced asbestos assessor such as AirSafe is engaged to oversee the works and ensure that all the required measures, inspections, and testing are followed such as airborne fibre monitoring which is considered necessary for Class A removals and recommended for Class B removal depending on the nature of work being undertaken.\n• Make sure clearance inspections are conducted by an independent licensed assessor such as AirSafe.\n• Make sure air monitoring is conducted where work requiring a Class A licence is being carried out, and continues until clearance.\n\nHealth monitoring: workers who carry out licensed asbestos removal work must have an initial asbestos medical within 4 weeks of starting, then a full asbestos medical every 2 years. The PCBU must arrange and pay for this and keep the reports for at least 40 years.\n\nThe workplace PCBU who knows licensed asbestos removal work is being carried out at the Work-place must:\n• Make sure people at the workplace are informed about the asbestos removal and provide them with appropriate information (e.g. tenants, workers, contractors, others as applicable)\n• Take reasonable steps to make sure people in the immediate vicinity and/or in adjoining properties are informed about the asbestos removal (e.g. neighbours, the public)\n• Limit access to the asbestos work area.", "r142": "Under the Health and Safety at Work (Asbestos) Regulations 2016 the PCBU in this regards the employer must ensure that the working environment is free of airborne asbestos fibres.\n\nIf a PCBU knows, or can reasonably expect that there is a risk of exposure to respirable asbestos fibres in their workplace, it must make sure, so far as is reasonably practicable, that all asbestos or asbestos containing material (ACM) is identified. Any items that have not been confirmed through laboratory analysis must be assumed to contain asbestos until proven otherwise through certified laboratory analysis.\n\nAn employer must assess the risk of harm to the health and safety of an employee of the employer, or any other individual that is legally at the employer’s workplace, arising from the identified asbestos hazard. The employer must then eliminate any reasonably foreseeable risk to the safety and health of an employee of the employer, as well as any other personal legally at the employer’s workplace, that arises from the employer’s undertaking.\n\nIf removing the risk is not considered reasonably practical, then the employer must implement ways to control the risk.\n\nFurthermore, any new employees must receive the appropriate induction and training regarding the asbestos risk onsite and the control measures in place.\n\nIf a workplace has more than one PCBU, all PCBUs must, so far as is practicable, consult, co-operate with and coordinate activities with one another to make sure they meet their legal duties. An example of this is a tenant in a commercial building communicating with the building owner.", "r143": "Employees and contractors should not carry out any work that may disturb asbestos materials without adequately referring to the site Asbestos Materials Register and Asbestos Materials Management Plan and liaising with management.", "r144": "In order to be permitted to remove asbestos containing materials, the asbestos removalist must hold an appropriate asbestos removal license. A Class A (friable) license is required for friable asbestos removal and a Class B (non-friable) license is required for non-friable asbestos removals >10 m². The removalist contractor must present their license details to their clients. Other requirements include:\n• For licensed asbestos removal work (friable asbestos, or more than 10 m² of non-friable asbestos), the licensed asbestos removalist must give WorkSafe NZ written notice at least 5 days before the work starts.\n• The asbestos removalist contractor must complete the appropriate Risk Assessments and Safe Work Method Statements prior to work commencing.\n• The asbestos removalist must develop a site specific asbestos removal control plan. This has to be done in consultation with their client before commencing any asbestos removal work. The client must receive a final copy of this plan.\n• The asbestos removalist to ensure the removal is adequately supervised and carried out by suitably trained, licenced and competent persons in a safe manner.", "training": "All building occupants, contractors, workers, and any other individuals on site who might be exposed to asbestos materials as a result of being on the premises must have made available to them the full information on the occupational health and safety consequences of exposure to these asbestos materials and be provided with the appropriate control measures. The provision of this information should be recorded.\n\nIt is essential that the appropriate training and Information is provided to persons who may come into contact with asbestos materials in the workplace including building occupants, contractors, workers, and others. The training may include the following:\n• The purpose of the training.\n• The potential health risks associated with the asbestos material.\n• Uses, types and likely occurrence of asbestos material in workplace buildings/plant, etc.\n• The responsibilities and roles of the trainee under the Asbestos Materials Management Plan.\n• Location, access and use of the site Asbestos Materials Register.\n• Safe work methods including maintenance procedures and control measures required to eliminate or minimise exposure to asbestos material risk including potential contamination to other areas.\n• Control levels and exposure standards for asbestos materials.\n• Schedule for removal/remediation of asbestos materials.\n• Maintenance and control measures, personal protective equipment and work methods required to minimise asbestos material risk including potential contamination of other areas.\n• Provide information on any health surveillance undertaken such as air monitoring.", "emerg": "If an Asbestos Containing Material or a material that is suspected to be asbestos containing is discovered or damaged, the procedure shown below in Figure 1 should be followed.", "record": "After you have handled an incident or emergency, make sure that everyone at the workplace knows what happened and how to prevent a similar event happening again.\n\nHow and where will information about incidents or emergencies be recorded?\n1. The incident will be recorded in the internal company risk register.\n2. An email will be sent notifying everyone at the work place about the incident, including a summary of the risk assessment and measures taken to address the incident as well as of any changes subsequent to the review of the asbestos hazardous materials register and asbestos management plan.", "d181": "The following documentation shall be prepared, or approved by [Client]:\n• Ensure that an asbestos management survey will be prepared (or an existing survey kept up to date) to record the presence and location of asbestos within each [Client]-owned building or structure constructed prior to January 2000. [Delete If not needed]\n• All buildings/structures built prior to January 2000 will have a refurbishment/demolition survey prepared. Prior to the refurbishment or demolition of a building or structure, a refurbishment/demolition survey will be prepared for buildings constructed prior to January 2000, or if there is suspicion that ACM may be present;\n• This AMP will be made readily available to the tenant/occupier of the building who shall make it available to all staff, contractors and maintenance workers involved in any physical/intrusive work on that building. The AMP should be reviewed and updated as and when required to ensure the AMP is current and valid (at least once every 5 years) or updated prior if any changes to the identified or suspected asbestos materials have occurred;\n• Where ‘asbestos removal work’ licenced is to be undertaken, an Asbestos Removal Control Plan will be prepared by the licenced asbestos removalist. This must be approved by the PCBU to the work being carried out;", "d182": "The PCBU must maintain records of known activities relating to asbestos works which have been undertaken on sites. The records will include:\n• Copies of all asbestos ‘management surveys’ for each [Client] building/site, including updates and amendments to ensure that the surveys remain current and can be relied on for future works;\n• Copies of all asbestos ‘refurbishment/demolition surveys’ prepared for specific works on building(s) or structure(s);\n• Copies of all asbestos Removal Control Plans and ‘close out’ reports from the removal contractor;\n• Air monitoring results; and\n• Asbestos clearance certificates indicating areas are safe to re-occupy after the asbestos removal works.", "d183": "Monitoring of work involving asbestos will depend on the nature of the activity being undertaken and the qualifications and experience of those undertaking the work. At a minimum, the PCBU must review the relevant documentation prior to the contractor commencing the works (refer to Section 14.1). For Class A asbestos removal, a licenced asbestos assessor should be engaged to observe the works, undertake air monitoring and clearance inspections, and issue clearance certificates as required.\n\nFor minor low risk works asbestos monitoring is expected to be an exception.", "optNotes": "Notes:\n1. If the enclosure, encapsulation or sealing options are used in commercial buildings, the location of the asbestos must be clearly indicated and recorded.\n2. This option is only acceptable when ACM is in good condition and the barrier is designed to protect against mechanical damage.", "toc": "1.0 Executive Summary\n2.0 Scope\n3.0 Limitations\n4.0 Statutory Requirements\n5.0 Background on Asbestos\n6.0 The Workplace\n6.1 PCBU with management or control of the workplace\n6.2 Plan Preparation and Review\n7.0 Reviewing and Revising this Plan\n8.0 How to Use this Document\n9.0 Asbestos-Containing Material (ACM) Register\n10.0 Areas of No or Limited Access\n10.1 Other Potential General Occurrences\n11.0 Asbestos Risk Assessment Criteria\n11.1 Asbestos Management Control Options\n12.0 Asbestos Materials Management Review Table\n13.0 Principles of Asbestos Management\n14.0 Responsibilities\n14.1 Controller of Premises\n14.2 Employers\n14.3 Employees and Contractors\n14.4 Asbestos Removalists\n15.0 Awareness and Training\n16.0 Emergency Procedures\n16.1 Main contact person/s for incident/emergency management\n17.0 Procedures for Recording Details of Incidents or Emergencies Involving Asbestos or ACM\n18.0 Record Keeping, Documentation and Monitoring\n18.1 Documentation\n18.2 Record Keeping\n18.3 Monitoring\nAppendix A – Site Plan\nAppendix B – Asbestos Building Materials Management Survey", "worksafe": "WorkSafe information:\n• Asbestos management plans\n• Management and removal of asbestos", "r101": "Other potential occurrences in addition to the specific hazardous material occurrences identified in the hazardous materials register are:\n• Fibrous cement sheeting (FCS) could be present under the ceramic tile floors, if present, AirSafe recommends that the FCS which may contain asbestos is sampled to confirm the presence of asbestos. It is not possible to investigate this material without removing tiles.\n• Air conditioning ducting and heater banks (if present) could contain asbestos millboard unless confirmed otherwise through laboratory analysis.\n• Old fluorescent lights and house capacitors could contain PCBs which would require more detailed inspection and sampling analysis to confirm otherwise."};
const ACM_OPTS = [["1", "Removal", "Complete removal of asbestos or ACM from building", "• surface is friable or asbestos is poorly bonded\n• asbestos is severely water-damaged or liable to damage or deterioration\n• there is lichen growth or lichen-related damage\n• asbestos is located in air conditioning ducts\n• airborne asbestos levels exceed trace level\n• other control techniques are inappropriate", "• asbestos is located on complex or inaccessible surfaces\n• removal would be extremely difficult and other techniques are satisfactory"], ["2", "Encapsulation (Notes 1, 2)", "Coating ACM with a product that penetrates into and hardens the material", "• asbestos removal is difficult or not feasible\n• minimal likelihood of asbestos being damaged\n• building has a short life expectancy\n• asbestos is visible for regular assessment", "• asbestos is deteriorating or is water-damaged\n• applying the sealant may damage the asbestos\n• area of damaged asbestos is large"], ["3", "Sealing", "Applying a protective coating that creates an impermeable seal for the asbestos", "• asbestos removal is difficult or not feasible\n• minimal likelihood of asbestos being damaged\n• building has a short life expectancy\n• asbestos is readily visible for regular assessment", "• asbestos is deteriorating or has been water- damaged\n• applying the sealant may damage the asbestos\n• area of damaged asbestos is large"], ["4", "Enclosure (Notes 1, 2)", "Placing a barrier between ACM and the surrounding environment", "• asbestos removal is extremely difficult\n• fibres can be fully contained within the enclosure\n• most of the surface is inaccessible (enclosed)\n• disturbance to, or entry into the enclosure is unlikely", "• enclosure is liable to be damaged or water damage may occur\n• asbestos cannot be fully enclosed"], ["5", "Deferral", "No action taken at the present time", "• risk of asbestos exposure is negligible, and\n• asbestos is inaccessible and fully contained, or asbestos is stable and unlikely to be damaged", "• there is a possibility of asbestos damage or deterioration\n• airborne asbestos dust levels exceed trace level"]];

/* =========================================================================
   ASBESTOS CONTAINING BUILDING MATERIALS MANAGEMENT PLAN (AMP)
   ========================================================================= */
const TPL_ACM = (() => {
  const X = ACM_TEXT;
  const T = (key, text, rows) => ({ type: "text", key, rows: rows || 6, def: text });
  const contact = (pre, who) => [
    { type: "field", key: pre + "Name", label: (who ? who + " – " : "") + "Name" },
    { type: "field", key: pre + "Position", label: (who ? who + " – " : "") + "Position/job title" },
    { type: "field", key: pre + "Email", label: (who ? who + " – " : "") + "Email" },
    { type: "field", key: pre + "Mobile", label: (who ? who + " – " : "") + "Mobile phone" }
  ];
  const cover = COMMON_COVER(false, false).map(f => f.key === "reportNo" ? { ...f, def: "AS-19XXX.XXX.V0.1-AMP" } : f);
  return {
    id: "acm",
    family: "record",
    tileName: "ACM Management Plan",
    shortName: "ACM Management Plan",
    subtitle: "Asbestos Management Plan",
    docTitle: "ASBESTOS CONTAINING BUILDING MATERIALS MANAGEMENT PLAN",
    fileLabel: "ACM_Management_Plan",
    accent: "#2563ab",
    titleHalfPts: 56, titlePx: 36, coverImg: "cover-acm.jpg", plain: true,
    cover: { fields: cover, reportFields: [] },
    sections: [
      { id: "qd", title: "QUICK DETAILS (fills the [brackets] and xxxxx in the plan)", editorOnly: true, unnumbered: true, blocks: [
        { type: "field", key: "qdClient", label: "Client name" },
        { type: "field", key: "qdCompany", label: "Company name (only if different from the client)" },
        { type: "field", key: "qdBuilding", label: "Building name" },
        { type: "field", key: "qdSide", label: "Side of the site the building is on (North / East / South / West)" },
        { type: "field", key: "qdStreet", label: "Street or road it faces" },
        { type: "field", key: "qdPrevNo", label: "Previous AirSafe report number (the survey)" },
        { type: "field", key: "qdPrevDate", label: "Previous AirSafe report date", fieldType: "date" }
      ] },
      { id: "s0", title: "ABOUT THIS PLAN", plainTitle: "Asbestos Containing Building Materials Management Plan", unnumbered: true, blocks: [
        T("disclaimer", "AirSafe Ltd has prepared the following report in accordance to the scope provided by the client for the sole purpose use by the client. AirSafe Ltd believes the information contained herein to be accurate. The report was prepared with all reasonable skill, attentiveness and rigour, while considering the allocated time and resources designated to the project by arrangement with the Client.\n\nThis report is for the exclusive use of XXXXXXX\n\nNo guarantees or warranties are expressed or should be inferred by any third parties. All of AirSafe’s document(s) and/or information, including this report, cannot to be reproduced or reviewed except in full. All documents and reports are prepared for the client’s objectives and scope of works, and thus should not be relied upon by any third party as a basis for future decision-making without the written consent from AirSafe.\n\nAirSafe refutes any liability for any contained information within this compiled report for any future undertaking outside the agreed scope of work with the Client. AirSafe takes no responsibility for any lack of information from the client which may impact on the scope of this report.", 10),
        { type: "field", key: "preparedBy", label: "Prepared by", def: "Ahmad Shendi" },
        { type: "field", key: "checkedBy", label: "Checked and Authorised by" },
        T("regs", X.regs, 5),
        T("worksafe", X.worksafe, 3),
        T("consult", "You must engage and consult with workers when you are identifying hazards and working out how to manage risks.", 2)
      ] },
      { id: "sc", title: "CONTENTS", plainTitle: "Table of Contents", unnumbered: true, ownPage: true, blocks: [] },
      { id: "s1", title: "1.0 EXECUTIVE SUMMARY", ownPage: true, plainTitle: "Executive Summary", blocks: [ T("exec", X.exec, 8) ] },
      { id: "s2", collapsed: true, title: "2.0 SCOPE", plainTitle: "Scope", blocks: [ T("scope", X.scope, 10) ] },
      { id: "s3", collapsed: true, title: "3.0 LIMITATIONS", plainTitle: "Limitations", blocks: [ T("limits", X.limits, 10) ] },
      { id: "s4", collapsed: true, title: "4.0 STATUTORY REQUIREMENTS", plainTitle: "Statutory Requirements", blocks: [ T("statutory", X.statutory, 8) ] },
      { id: "s5", collapsed: true, title: "5.0 BACKGROUND ON ASBESTOS", plainTitle: "Background on Asbestos", blocks: [ T("background", X.background, 10) ] },
      { id: "s6", title: "6.0 THE WORKPLACE", plainTitle: "The Workplace", blocks: [
        T("workplaceIntro", X.workplaceIntro, 3),
        T("workplaceCovers", X.workplaceCovers, 2),
        { type: "field", key: "workplaceAddress", label: "Business name and street address of workplace" },
        T("workplaceNote", X.workplaceNote, 3),
        { type: "sub", text: "6.1 PCBU with management or control of the workplace" },
        T("pcbuNote", X.pcbuNote, 2),
        ...contact("pcbu"),
        { type: "sub", text: "6.2 Plan Preparation and Review" },
        { type: "text", key: "planPreparedBy", rows: 1, def: "Plan prepared by" },
        ...contact("prep"),
        { type: "field", key: "planDate", label: "Date" },
        { type: "field", key: "planVersion", label: "Version", def: "V0.1" }
      ] },
      { id: "s7", title: "7.0 REVIEWING AND REVISING THIS PLAN", plainTitle: "Reviewing and Revising this Plan", blocks: [
        T("review", X.review, 8),
        { type: "grid", key: "g1", title: "Table 1 Provisional Timetable for Review",
          cols: [{ h: "", w: 22 }, { h: "Risk Assessments", w: 20 }, { h: "Asbestos Materials Register", w: 23 }, { h: "Asbestos Management Plan", w: 35 }],
          rows: [["Last updated", "", "", ""], ["Review required before", "", "", "Upon review of the Asbestos Materials Register"]] }
      ] },
      { id: "s8", collapsed: true, title: "8.0 HOW TO USE THIS DOCUMENT", plainTitle: "How to Use this Document", blocks: [ T("howto", X.howto, 8) ] },
      { id: "s9", collapsed: true, title: "9.0 ASBESTOS-CONTAINING MATERIAL (ACM) REGISTER", plainTitle: "Asbestos-Containing Material (ACM) Register", blocks: [ T("acmReg", X.acmReg, 10) ] },
      { id: "s10", title: "10.0 AREAS OF NO OR LIMITED ACCESS", plainTitle: "Areas of No or Limited Access", blocks: [
        T("limitedIntro", X.limitedIntro, 3),
        { type: "grid", key: "g2", title: "Areas of No or Limited Access",
          cols: [{ h: "Location (Room/Area)", w: 28 }, { h: "Limited Access/No Access", w: 22 }, { h: "Reason(s) Why Limited Access/or No Access was Available", w: 50 }],
          rows: [["", "", ""]] },
        T("moreover", X.moreover, 12),
        T("limitedAfter", X.limitedAfter, 6),
        { type: "sub", text: "10.1 Other Potential General Occurrences" },
        T("r101", X.r101, 6)
      ] },
      { id: "s11", collapsed: true, title: "11.0 ASBESTOS RISK ASSESSMENT CRITERIA", plainTitle: "Asbestos Risk Assessment Criteria", blocks: [
        T("risk", X.risk, 12),
        { type: "sub", text: "11.1 Asbestos Management Control Options" },
        T("control", X.control, 10),
        { type: "grid", key: "g3", title: "Asbestos Management Options",
          cols: [{ h: "Recommendation Number", w: 14 }, { h: "Asbestos Management Option", w: 14 }, { h: "Option Involves", w: 19 }, { h: "Appropriate When", w: 28 }, { h: "Not Appropriate When", w: 25 }],
          rows: ACM_OPTS },
        T("optNotes", X.optNotes, 4)
      ] },
      { id: "s12", title: "12.0 ASBESTOS MATERIALS MANAGEMENT REVIEW TABLE", plainTitle: "Asbestos Materials Management Review Table", blocks: [
        T("reviewIntro", X.reviewIntro, 3),
        { type: "grid", key: "g4", title: "Asbestos Materials Management Review Table",
          cols: [{ h: "Item Location & Material Type", w: 21 }, { h: "Condition", w: 14 }, { h: "Risk Assessment Rating*", w: 15 }, { h: "Recommendation Number", w: 19 }, { h: "Action Taken and Date", w: 15 }, { h: "Site Manager Name and Signature", w: 16 }],
          rows: [["Building Interior", "", "", "", "", ""], ["", "", "", "", "", ""]] },
        T("reviewAfter", X.reviewAfter, 2)
      ] },
      { id: "s13", collapsed: true, title: "13.0 PRINCIPLES OF ASBESTOS MANAGEMENT", plainTitle: "Principles of Asbestos Management", blocks: [ T("principles", X.principles, 8) ] },
      { id: "sfig", collapsed: true, title: "WHERE ASBESTOS CAN BE FOUND IN A NEW ZEALAND INDUSTRIAL BUILDING", plainTitle: "Where asbestos can be found in a New Zealand industrial building", unnumbered: true, ownPage: true, blocks: [
        T("figIntro", "www.worksafe.govt.nz/topic-and-industry/asbestos", 1),
        { type: "figure", title: "", src: "asbestos-locations.png", w: 1085, h: 736 },
        T("figNote", "ACM stands for asbestos-containing material. Buildings constructed before 2000 are likely to contain asbestos materials. The diagram shows areas where materials containing asbestos were commonly used during construction. These materials are not dangerous if they are in a good condition and remain undisturbed.", 4)
      ] },
      { id: "s14", collapsed: true, title: "14.0 RESPONSIBILITIES", plainTitle: "Responsibilities", blocks: [
        T("resp", X.resp, 3),
        { type: "sub", text: "14.1 Controller of Premises" },
        T("r141", X.r141, 16),
        { type: "sub", text: "14.2 Employers" },
        T("r142", X.r142, 8),
        { type: "sub", text: "14.3 Employees and Contractors" },
        T("r143", X.r143, 3),
        { type: "sub", text: "14.4 Asbestos Removalists" },
        T("r144", X.r144, 6)
      ] },
      { id: "s15", collapsed: true, title: "15.0 AWARENESS AND TRAINING", plainTitle: "Awareness and Training", blocks: [ T("training", X.training, 10) ] },
      { id: "s16", title: "16.0 EMERGENCY PROCEDURES", plainTitle: "Emergency Procedures", ownPage: true, blocks: [
        T("emerg", X.emerg, 3),
        { type: "figure", title: "Figure 1 Emergency Procedures Chart", src: "emergency-chart.png", w: 1500, h: 1608 },
        { type: "sub", text: "16.1 Main contact person/s for incident/emergency management (e.g. site manager, facilities manager)" },
        ...contact("c1", "Contact 1"),
        ...contact("c2", "Contact 2")
      ] },
      { id: "s17", collapsed: true, title: "17.0 PROCEDURES FOR RECORDING DETAILS OF INCIDENTS OR EMERGENCIES INVOLVING ASBESTOS OR ACM", plainTitle: "Procedures for Recording Details of Incidents or Emergencies Involving Asbestos or ACM", blocks: [ T("record", X.record, 8) ] },
      { id: "s18", collapsed: true, title: "18.0 RECORD KEEPING, DOCUMENTATION AND MONITORING", plainTitle: "Record Keeping, Documentation and Monitoring", blocks: [
        { type: "sub", text: "18.1 Documentation" },
        T("d181", X.d181, 8),
        { type: "sub", text: "18.2 Record Keeping" },
        T("d182", X.d182, 6),
        { type: "sub", text: "18.3 Monitoring" },
        T("d183", X.d183, 4)
      ] },
      { id: "appA", title: "APPENDIX A — Site Plan", photos: true, attachments: true, blocks: [] },
      { id: "appB", title: "APPENDIX B — Asbestos Building Materials Management Survey", photos: true, attachments: true, blocks: [] }
    ]
  };
})();


/* =========================================================================
   LETTER OF ADVICE (recommendations letter): a letter on AirSafe letterhead, not a boxed report.
   ========================================================================= */
const TPL_LOA = (() => {
  const T = (key, rows, def) => ({ type: "text", key, rows, def: def || "" });
  return {
    id: "loa",
    family: "letter",
    layout: "letter",             // own plain letter layout (letterhead background), not the report layout
    tileName: "Letter of Advice",
    shortName: "Letter of Advice",
    subtitle: "Recommendations letter",
    docTitle: "Letter of Advice",
    fileLabel: "Letter_of_Advice",
    accent: "#2563ab",
    cover: {
      fields: [
        { key: "dateOfIssue", label: "Date of letter", type: "date" },
        { key: "reportNo", label: "Reference", type: "text", def: "AS-19XXX.XXX-RL-L0X" },
        { key: "siteAddress", label: "Site Address (for the subject line)", type: "text" }
      ],
      reportFields: []
    },
    sections: [
      { id: "s1", title: "ADDRESSEE", blocks: [
        { type: "field", key: "recipientName", label: "Contact person (letter is addressed to)" },
        { type: "sub", text: "Client's postal address (one line each: street, suburb, city, postcode)" },
        T("recipientAddress", 3),
        { type: "field", key: "attention", label: "Attention (optional, e.g. Project Manager; leave blank if not needed)" },
        { type: "field", key: "dearName", label: "Greeting name (shows as “Dear …,”; e.g. Jane or Jane Citizen)" },
        { type: "field", key: "subjectReason", label: "Subject line ending: shows as “…site address for [your words]”, e.g. asbestos in soil (optional)" }
      ] },
      { id: "s2", title: "OPENING", blocks: [
        { type: "scenario", key: "scenario", label: "Quick start: pick the situation and the main paragraphs are filled in for you (you can still edit them)" },
        { type: "field", key: "contact", label: "Client contact person" },
        { type: "field", key: "clientCompany", label: "Company / client name" },
        { type: "field", key: "inspectionDate", label: "Site inspection date", fieldType: "date" },
        { type: "sub", text: "Reason for the letter (completes: “…over the phone it was understood that …”)" },
        T("reason", 4),
        { type: "sub", text: "Regulation requirements (survey / register / management plan that was needed)" },
        T("regs", 5)
      ] },
      { id: "s3", title: "BACKGROUND AND SITE OBSERVATIONS", blocks: [ { type: "obs", key: "backgroundSel" }, T("background", 8) ] },
      { id: "s4", title: "SAMPLING AND ANALYSIS OF SUSPECTED ACMS", blocks: [
        { type: "field", key: "sampleCount", label: "Number / type of samples" },
        { type: "grid", key: "g1", title: "Table 1  Sample Laboratory Analysis Results and Locations",
          cols: [{ h: "Sample Reference", w: 20 }, { h: "Sample Type", w: 20 }, { h: "Result", w: 25 }, { h: "Sample Location", w: 35 }],
          rows: [["", "", "", ""]] }
      ] },
      { id: "s5", title: "RECOMMENDATIONS", blocks: [
        { type: "sub", text: "Immediate Action (comment on any friable asbestos; removals / encapsulation)" },
        T("immediate", 4),
        { type: "sub", text: "Recommended Remedial Action: press ✕ on any paragraph you don't need (you can add it back below the list)" },
        { type: "plist", key: "recs", items: [{"t": "Based on site observations and analysis results of samples obtained, AirSafe recommends all asbestos remedial actions to be undertaken by an appropriately licensed (Class A or Class B, as the work requires), experienced Asbestos Removal Contractor working in accordance with the Health and Safety at Work (Asbestos) Regulations 2016 and the Approved Code of Practice for the Management and Removal of Asbestos (ACOP). The Licensed Asbestos Removal Contractor must seek all necessary approvals, which include notifying WorkSafe NZ in writing at least five days before the licensed asbestos removal work commences. Furthermore, any additional friable or non-friable asbestos of more than 10m² identified during the course of the works must also be removed by an experienced licensed asbestos removal contractor.", "b": false, "on": true}, {"t": "AirSafe advises that the following remedial actions are considered. The recommended list of remedial action measures should only be seen as a guideline. It is advised that both a licensed asbestos assessor such as AirSafe and a qualified licensed Asbestos Removal Contractor review and finalise the most effective remedial action required for the specific site conditions.", "b": false, "on": true}, {"t": "As per regulation 37 of the Health and Safety at Work (Asbestos) Regulations 2016, barriers must be erected to delineate the asbestos removal area.", "b": true, "on": true}, {"t": "As per regulation 37 of the Health and Safety at Work (Asbestos) Regulations 2016, an asbestos removalist must ensure that signs are appropriately erected at the asbestos removal area and that the sign clearly indicates the presence and location of asbestos and the fact that asbestos removal work is being carried out. All signage posted must comply with AS 1319-1994 Safety Signs for the Occupational Environment.", "b": true, "on": true}, {"t": "A licensed asbestos consultant, such as AirSafe, should be engaged to carry out a clearance inspection of the removal area subsequent to the completion of removal. Upon the satisfactory completion of the clearance inspection, the consultant will issue a clearance certificate stating that the area is suitable for re-occupation or for works to continue. Obtaining a clearance certificate following asbestos removal is mandatory as stated under regulation 42 of the Health and Safety at Work (Asbestos) Regulations 2016.", "b": true, "on": true}, {"t": "All Personal Protective Equipment (PPE) and Respiratory Protective Equipment (RPE) required during the removal must conform to AS/NZS 1716:2012 Respiratory Protective Devices and AS/NZS 1715:2009 Selection, Use and Maintenance of Respiratory Protective Equipment.", "b": true, "on": true}, {"t": "Contaminated PPE and RPE must be decontaminated or disposed of in conformance with regulation 40 of the Health and Safety at Work (Asbestos) Regulations 2016.", "b": true, "on": true}, {"t": "In general accordance with the Health and Safety at Work (Asbestos) Regulations 2016 and the ACOP, Work In Progress air monitoring should be performed to ensure that the asbestos removal control measures are effective. Although air monitoring is not required for Class B asbestos removal work, it is highly recommended that Work In Progress air monitoring is carried out to confirm that the control measures in place are effective in eliminating or minimising exposure to airborne asbestos, and to make sure that the airborne contamination standard for asbestos is not exceeded. Work In Progress and Clearance air monitoring is mandatory when removing friable asbestos (see regulation 43 of the Health and Safety at Work (Asbestos) Regulations 2016). Apart from the requirements for Class A (friable) asbestos work, the need for air monitoring should be determined in consultation with a licensed asbestos assessor or competent person as prescribed in the ACOP.", "b": false, "on": true}, {"air": true, "t": "Considering the extent of contamination to the site and that the friability of the soil has not been determined, AirSafe recommends that Work In Progress air monitoring is carried out as a precautionary measure to ensure that the remediation control measures are effective in eliminating or minimising the exposure to airborne asbestos and to confirm that the airborne contamination standard for asbestos is not exceeded. Air monitoring should also be considered if the removal is being carried out in, or next to, a public location.", "b": false, "on": false}, {"t": "In order to avoid any conflict of interest, the consultant conducting the air monitoring and clearance inspection should preferably be independent of the Asbestos Removal Contractor and should be directly commissioned by the Client to undertake the work and report directly to them.", "b": false, "on": true}] }
      ] },
      { id: "s6", title: "CLOSING", blocks: [
        { type: "sub", text: "Closing paragraphs: press ✕ on any you don't need" },
        { type: "plist", key: "closingList", items: [{"t": "Due to the nature of this inspection, it is likely that asbestos containing or suspected materials could potentially be discovered below the ground surface and/or located in areas which were inaccessible or visually obscured during the inspection. AirSafe recommends the client or any other third party consult professional advice from a qualified asbestos assessor if any further suspected asbestos containing materials are discovered. Access to the area(s) should be restricted until professional advice has been sought from a qualified assessor such as AirSafe.", "b": false, "on": true}, {"t": "All samples were obtained in a professional manner, with due diligence and proper care to determine the extent of asbestos contamination. Sample analysis alone cannot be solely relied on to identify the risk associated with free fibre asbestos (friable) in relation to the extent of contamination. Therefore, recommendations within this report are subject to onsite visual observations at the time of inspection.", "b": false, "on": true}, {"t": "All inspections and samples obtained are conducted in a professional manner, with due diligence and proper care to determine the extent of asbestos contamination. However, due to the incommensurate costs of potential damages or liability in relation to the cost of our consultancy services, AirSafe is unable to guarantee that all related ACMs and its associated hazard issues have been identified and/or addressed.", "b": false, "on": true}, {"t": "All works outlined in this report in relation to the asbestos contamination must be carried out in strict adherence to the Health and Safety at Work (Asbestos) Regulations 2016 and should be revised for further information regarding measures and procedures relating to effective asbestos remediation works and management.", "b": false, "on": true}, {"t": "This report was designed to provide sufficient detail regarding your current requirements and we trust that it provides the required measures to proceed with the required works in relation to your site. Please feel free to contact us on (021) 292 9688 regarding any queries regarding the recommendations outlined in this report.", "b": false, "on": true}] },
        { type: "sub", text: "Signed off by" },
        { type: "sigtext", key: "signoff", rows: 5, def: "Ahmad Shendi\n\nBSc, PGDipSci (EnvMan), MSc (Hons)\nProject Consultant – Licensed Asbestos Assessor\nInfo@airsafe.net.nz | www.airsafe.net.nz\nMobile: (+64) 21-292-9688" }
      ] }
    ]
  };
})();


/* Letter of Advice quick-start situations: each fills the main bespoke paragraphs (all still editable). */
const LOA_SCENARIOS = {
  "Refurbishment / renovation without an asbestos survey": {
    reason: "refurbishment works had started at the property without an asbestos survey having been carried out beforehand, and materials suspected to contain asbestos may have been disturbed.",
    regs: "To conform to the Health and Safety at Work (Asbestos) Regulations 2016, a PCBU must ensure an asbestos survey of the premises is carried out by a competent person before refurbishment or demolition work starts. The premises did not have an asbestos survey carried out prior to the commencement of the refurbishment works.",
    background: "It was understood from the client that the premises did not have an asbestos survey carried out prior to the commencement of the refurbishment works. Materials suspected to contain asbestos were disturbed during the works.",
    immediate: "• Stop all works in the affected area until the extent of any asbestos contamination is confirmed.\n• Restrict access to the affected area to essential personnel only.", airOn: false },
  "Demolition without an asbestos survey": {
    reason: "demolition works had started at the property without a demolition asbestos survey having been carried out beforehand.",
    regs: "To conform to the Health and Safety at Work (Asbestos) Regulations 2016, a PCBU must ensure an asbestos demolition survey of the premises is carried out by a competent person before demolition work starts. The premises did not have an asbestos demolition survey carried out prior to the commencement of the demolition works.",
    background: "It was understood from the client that the premises did not have an asbestos demolition survey carried out prior to the commencement of the demolition works. Materials suspected to contain asbestos may have been demolished and mixed with other demolition waste.",
    immediate: "• Stop all demolition works until the extent of any asbestos contamination is confirmed.\n• Restrict access to the site and to any demolition waste.", airOn: false },
  "Friable asbestos / asbestos dust contamination": {
    reason: "friable asbestos or asbestos dust may be present following disturbance of asbestos containing materials.",
    regs: "To conform to the Health and Safety at Work (Asbestos) Regulations 2016, the removal of friable asbestos and asbestos contaminated dust (ACD) must be carried out by a Class A licensed asbestos removalist.",
    background: "Friable asbestos and/or asbestos contaminated dust was identified at the site following disturbance of asbestos containing materials.",
    immediate: "• Restrict access to the affected area immediately.\n• Stop any works that may further disturb the affected materials.\n• Do not attempt to clean up the contamination.", airOn: false },
  "Asbestos in soil / ground surface": {
    reason: "asbestos containing materials were found on or in the ground at the property.",
    regs: "To conform to the Health and Safety at Work (Asbestos) Regulations 2016, a PCBU must manage the risks from asbestos found at the workplace, including asbestos in soil.",
    background: "Fragments of materials suspected to contain asbestos were observed on and in the ground surface at the property. The extent of the contamination has not yet been determined.",
    immediate: "• Restrict access to the affected area.\n• Do not disturb the soil until further advice is provided.", airOn: true }
};

/* Letter of Advice: tap-to-build Background and Site Observations options */
const OBS_PURPOSE = ["a visual investigation and sampling regime", "a visual inspection and sampling regime of suspected asbestos containing materials", "a visual inspection only", "a visual investigation of suspected asbestos contaminated dust"];
const OBS_IN = ["living room", "bedroom", "kitchen", "bathroom", "laundry", "hallway", "garage", "ceiling space", "sub-floor"];
const OBS_EX = ["outdoor area", "external cladding", "roof", "soffits / eaves", "fences", "ground / garden", "driveway", "shed"];
const OBS_SEEN = ["broken fibre cement sheets on the ground", "damaged fibre cement sheeting", "fibre cement fragments in the soil", "damaged ceiling lining", "textured ceiling coating", "damaged vinyl flooring", "dust and debris from disturbed materials", "demolition waste on site", "materials suspected to contain asbestos"];

/* Form 5A: Air Sampling Field Worksheet (landscape field form with its own layout) */
const TPL_F5A = (() => {
  const F = (key, label, extra) => Object.assign({ type: "field", key, label }, extra || {});
  const cols = [["Slide No.", 5], ["Filter Holder No.", 6], ["Pump No.", 5], ["Monitor Location", 22], ["Type* (B / W / C / R)", 4],
    ["Airflow Before (mL/min)", 6], ["Airflow After (mL/min)", 6], ["Airflow Average (mL/min)", 6], ["Time On", 5], ["Time Off", 5], ["Time Mins", 5],
    ["Volume (L)", 6], ["Fields counted", 6], ["Results Fibres", 6], ["Results Conc. Fb/mL", 7]];
  return {
    id: "f5a",
    family: "form",
    layout: "f5a",
    tileName: "Form 5A Air Sampling",
    shortName: "Form 5A Air Sampling",
    subtitle: "Air sampling field worksheet",
    docTitle: "Air Sampling Field Worksheet",
    fileLabel: "Form_5A_Air_Sampling_Field_Sheet",
    accent: "#0f766e",
    cover: {
      fields: [
        { key: "dateOfIssue", label: "Date", type: "date" },
        { key: "reportNo", label: "Job No.", type: "text" },
        { key: "siteAddress", label: "Work Site", type: "text" }
      ],
      reportFields: []
    },
    sections: [
      { id: "s1", title: "CLIENT", blocks: [
        F("client", "Client"), F("contact", "Contact"),
        { type: "sub", text: "Client address (one line each)" }, { type: "text", key: "clientAddress", rows: 3, def: "" },
        F("phone", "Phone No."), F("email", "Email")
      ] },
      { id: "s2", title: "WORK DETAILS", blocks: [
        F("workArea", "Work Area"), F("description", "Description"),
        F("rotameter", "Rotameter No."), F("timePiece", "Time Piece No."), F("sampledBy", "Sampled By"),
        F("pageNo", "Page", { def: "1" }), F("pageOf", "Of (total pages)", { def: "1" })
      ] },
      { id: "s3", title: "SAMPLES", blocks: [
        { type: "grid", key: "g1", wide: true, title: "Samples (add a row for each sample; Type: Background B, Work In Progress W, Clearance C, Reassurance R)",
          cols: cols.map(c => ({ h: c[0], w: c[1] })), rows: [0, 1, 2, 3, 4, 5, 6].map(() => cols.map(() => "")) }
      ] },
      { id: "s4", title: "COUNTING AND NOTES", blocks: [
        F("countedBy", "Counted by"), F("dateCounted", "Date counted", { fieldType: "date" }), F("transfers", "Transfers from count sheet checked"),
        F("tickClient", "Volume measurement performed by client, therefore not covered by Scope of Accreditation (tick if required on report)", { fieldType: "select", options: ["No", "Yes"] }),
        F("tickOutside", "Volumes of all samples are outside the parameters set out in the Code of Practice (tick if required on report)", { fieldType: "select", options: ["No", "Yes"] }),
        { type: "sub", text: "Comments" }, { type: "text", key: "comments", rows: 3, def: "" }
      ] }
    ]
  };
})();

/* Safe Work Method Statements (SWMS-001, SWMS-004): AirSafe-styled, own layout */
const SWMS_HELP = "One line per bullet. Start a line with “- ” for a sub-bullet. Leave “Task step” blank to add another hazard under the step above. Step numbers are added automatically.";
function makeSwms(c) {
  const F = (key, label, extra) => Object.assign({ type: "field", key, label }, extra || {});
  return {
    id: c.id, family: "swms", layout: "swms",
    tileName: c.tile, shortName: c.tile, subtitle: "Safe Work Method Statement", docTitle: "Safe Work Method Statement (SWMS)",
    fileLabel: c.file, accent: "#1b4f8a",
    cover: { fields: [
      { key: "task", label: "Task", type: "text", def: c.task },
      { key: "reportNo", label: "SWMS No.", type: "text", def: c.no },
      { key: "siteAddress", label: "Site address (added on site)", type: "text" }
    ], reportFields: [] },
    sections: [
      { id: "s1", title: "DETAILS", blocks: [
        F("reviewer", "Reviewer"), F("dateReviewed", "Date reviewed", { fieldType: "date" }), F("approver", "Approver"), F("dateApproved", "Date approved", { fieldType: "date" }),
        F("permit", "Permit(s) to work required?", { fieldType: "select", options: ["No", "Yes"] }), F("permitDetails", "Permit details"),
        F("equipment", "Field equipment including signage / barriers", { def: c.equipment }),
        F("highRisk", "High Risk Construction Work? (if applicable, specify type(s) as per WHS / OHS Regulations)", { def: c.highRisk }),
        F("ppe", "Personal Protective Equipment (select and detail)", { def: c.ppe }),
        F("project", "*Project"), F("projectNo", "*Project number"),
        F("complyBy", "*Person responsible for ensuring compliance with SWMS"), F("reviewBy", "*Person responsible for on-site reviews of the SWMS"),
        F("nextReview", "Next review date", { fieldType: "date" })
      ] },
      { id: "s2", title: "TASK STEPS, HAZARDS AND CONTROL MEASURES", blocks: [
        { type: "grid", key: "g1", tall: true, title: "Steps", caption: SWMS_HELP,
          cols: [{ h: "What are the task steps?", w: 20 }, { h: "What are the hazards?", w: 24 }, { h: "What are the control measures?", w: 56 }],
          rows: c.rows }
      ] },
      { id: "s3", title: "EMERGENCY PROCEDURES", defaultHidden: !(c.emergency && c.emergency.length), blocks: [
        { type: "grid", key: "g2", tall: true, title: "Emergency procedures", caption: "One line per bullet. Add a row for each emergency scenario. Switch this section off (top right) to leave it out.",
          cols: [{ h: "Emergency Scenario", w: 18 }, { h: "Immediate Actions", w: 31 }, { h: "Follow-Up Procedures", w: 31 }, { h: "Additional Notes for Solo Workers", w: 20 }],
          rows: (c.emergency && c.emergency.length) ? c.emergency : [["", "", "", ""]] }
      ] },
      { id: "s4", title: "SIGN-IN TABLE (last page)", unnumbered: true, blocks: [
        { type: "sub", text: "First row of the table is filled in for you, with your saved signature" },
        F("signName", "Name", { def: "Ahmad Shendi" }),
        F("signCompany", "Company", { def: "AirSafe Environmental Solutions Ltd" }),
        F("signDate", "Date (change it if needed)", { fieldType: "date", def: (() => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); })() }),
        F("signExtraRows", "Blank rows for other people to sign (choose 0 if it is only you)", { fieldType: "select", options: ["0", "1", "2", "3", "4", "5", "6", "7", "8"], def: "6" })
      ] }
    ]
  };
}
const TPL_SWMS1 = makeSwms({ id: "swms1", tile: "SWMS-001 Sample Collection", file: "SWMS-001_Asbestos_Sample_Collection", task: "Asbestos sample collection", no: "SWMS-001",
  equipment: "Survey kit", highRisk: "N/A", ppe: "Respirator fitted with Class P2 filter", rows: [["Select sample site", "Work at height", "Comply with the SWMS for working at height."], ["", "Electrical", "Do NOT collect samples from electrical switchboards or from any other areas where live electrical hazards are present."], ["", "Confined spaces", "Do NOT enter confined spaces to collect samples unless trained and authorised to do so, and must be in accordance with confined space entry requirements."], ["Collect sample", "Asbestos fibres", "Wet down the sample site prior to sampling. Use sharp bladed implements to avoid creating dust. Place sample directly into sample container and seal. Clean implements to avoid cross-contamination and repair sample divots using polyfilla or similar."], ["", "Sharp implements", "Use chisels or knives that have a locked blade and collect samples by placing the point of the blade of the sample surface and using a circular motion to collect a “disc” or “divot” of the suspect material. The sample bag should be positioned directly beneath the sample site to collect the sampled material."], ["Clean and decontaminate sample equipment", "Asbestos fibres", "Use alcohol wipes or similar to clean and decontaminate sampling implements immediately after each sample to avoid cross-contamination."], ["", "Sharp implements", "Take care when handling chisels and knives to avoid contact with the sharp edges. Clean blades by drawing the wet wipe away from the sharp edge. Do not draw the wet wipe along the blade or towards the sharp edge."], ["Repair sample site", "Asbestos fibres", "Immediately after collection of each sample, use polyfilla or similar to repair the exposed divot using a spatula or similar. If polyfilla is not appropriate, then apply a sealant such as PVA spray or spray paint directly onto the exposed sample site."]] });
const TPL_SWMS4 = makeSwms({ id: "swms4", tile: "SWMS-004 Ladder Use", file: "SWMS-004_Ladder_Use", task: "Ladder Use (portable)", no: "SWMS-004",
  equipment: "", highRisk: "", ppe: "", emergency: [["Fall from Ladder (e.g., slip, overbalance, or ladder turnover)", "Assess personal safety first; if conscious and able, check for injuries (e.g., head, spine, limbs) without unnecessary movement.\nAdminister self-first aid if minor (e.g., RICE for sprains from manual's first aid objective).\nCall 111 immediately if injured, in pain, or unable to move; provide name, location, injury details, and time of incident.\nIf trapped, attempt safe self-rescue only if trained; otherwise, wait for help.", "Record in the Accident Register/Form (manual's Section 5.1.3, form following that section) and First Aid Treatment Log (Section 9.6, form following that section).\nInvestigate causes (e.g., ladder setup) and update SWMS/hazard register (Section 5.3).\nNotify WorkSafe NZ within 7 days if serious harm (e.g., hospitalization, as per Section 5.4).\nContact family/next of kin if needed; seek medical evaluation for hidden injuries.\nReview and conduct a self-drill within 6 months (Section 8.7).", "Carry a fully stocked first aid kit (per Section 9.5: hardy material, CPR chart, notepad, contents list).\nPre-inform a trusted contact of your site and schedule; use a check-in app or timer for alerts.\nAs sole trader, log all incidents in a personal register for insurance/WorkSafe compliance."], ["Electric Shock (e.g., contact with power lines or faulty equipment)", "Ensure safety: Disconnect power if safe (e.g., at switchboard) without touching conductive parts.\nIf shocked: Call 111 immediately; do not touch surfaces; start CPR if trained and safe (per manual's CPR flow chart in kits).\nAvoid leaving the area unless hazard is isolated.", "Get medical evaluation (internal burns/heart issues possible); escort to medical centre if needed (Section 9.4).\nRecord in registers; notify WorkSafe if notifiable (Section 5.4).\nTag/quarantine equipment; update SWMS (e.g., better isolation checks).\nReport to energy authority if power lines involved.", "Prioritize prevention (e.g., insulated ladders, pre-checks per manual's electrical safety in Section 17).\nCarry burn dressings in kit; use phone for real-time hazard apps.\nAs lone worker, maintain current first aid/CPR certification (Section 9.3)."], ["Ladder Failure or Collapse (e.g., defective rung breaks)", "Evacuate area if unstable; if fallen, follow fall actions above.\nSecure site to prevent further risk.", "Tag ladder \"Out of Service\" (per manual's hazard reporting in Section 4.8.1); repair/dispose per standards.\nDocument (photos, notes in registers); review inspections (Section 5.3).\nSource replacement before resuming; notify WorkSafe if injury.", "Rigorous daily self-inspections (no team backup).\nKeep spare ladder or backup plan (e.g., hire alternatives).\nLog in personal safety journal."], ["Strain or Injury During Transport/Setup (e.g., pinch, back strain)", "Stop activity; apply self-first aid (e.g., rest, ice per manual).\nCall 111 if severe (e.g., unable to move).\nUse correct posture.", "Seek medical/physio if persistent; review manual handling in SWMS (Section 5.5 Return to Work).\nRecord in registers; update training plan if needed (Section 7.4).", "Limit loads to <20kg; use aids like trolleys.\nPlan jobs with breaks; self-assess risks daily (per manual's lone worker in Section 13.0 Working Offsite)."], ["General Emergency (e.g., heat exhaustion, sudden illness, fire near ladder)", "Move to safe/shaded area if possible.\nHydrate/rest; call 111 if worsening (dizziness, pain).\nFor fire: Assess vicinity; activate alarm if available; extinguish if safe (aim at base); evacuate calmly.", "Complete Incident Report Form (Section 8.6); review procedures/drills (Section 8.7, record form following that section).\nUpdate emergency plan (Section 8.2 checklist); notify WorkSafe if required.", "Carry kit with water/meds; self-drills every 6 months.\nFollow manual's offsite prep (Section 13.1: pre-commence checks, inform contacts)."]], rows: [["Select the correct ladder for the task", "Over-reaching required\nLadder failure\nElectric shock", "The ladder must be the correct size for the task to ensure the worker is able to comfortably perform the work without overreaching, being cramped or standing any higher than the third highest rung (with the exception of a 3-rung step-ladder).\nWhere possible use of platform ladder is preferred.\nThe ladder must have a minimum load rating of 120kg, be industrially rated and marked accordingly.\nThe ladder must be compliant with the relevant requirements of the AS1892 series.\nMetal or metal reinforced ladders are NOT to be used for electrical work, or when working near electricity. Use insulated (fibreglass) ladders."], ["Inspect the ladder for damage", "Defective ladder put into service.", "Pre-use check for:\n  - Missing, damaged or worn anti-slip feet\n  - Stones, grease, dirt stuck in ladder feet\n  - Mud, grease, oil on rungs or stiles\n  - Cracks or damage to rungs or stiles\n  - Missing, broken or weakened rungs\n  - Missing or damaged tie rods / braces\n  - Missing or loose screws, fasteners or rivets\n  - Unauthorised repairs\nDefective ladders to be tagged out of service and reported to supervisor."], ["Transport the ladder", "Ladder fatigue and damage\nStrain\nPinch points", "Ladder must be securely fastened to the supports to minimise chafing and the effects of road shock\nSupport ladder during transit to avoid sagging or springing. Minimise overhanging\nPre-inspect route to carry ladder – choose most direct route and one free of obstructions.\nCollapse ladder prior to carrying.\nUse correct manual handling techniques – bend knees, keep straight back, do not twist, lift with legs. Team lift if ladder is over 20kg.\nKeep hands clear of hinges and collapsing frame, consider wearing gloves"], ["Set up the ladder", "Incorrect setup\nUnauthorised use\nSlips and trips\nUnstable ladder\nEnvironmental conditions\nElectrocution", "Follow the manufacturer’s instructions for the erection and use of the ladder.\nEnsure all pins, latching and locking devices are engaged.\nAlways clearly delineate work area.\nNever leave an erect ladder unattended.\nKeep a minimum one meter clear step-off area at base of ladder.\nOnly set-up ladders on level and stable ground – minimal packers maybe used for levelling if required. Test by climbing on to the first rung and apply weight.\nAdditional controls must be out in place if ground is soft or slippery.\nPosition ladders >1m from edges of slabs or floors (increase this distance as working height increases) and avoid uncontrolled access ways or door swing-arcs.\nAll feet must be in contact with the ground, rungs should face the task (not side on)\nDo not set up ladders on elevated platforms such as scaffold.\nDo not use ladder in heavy rain, dew, extreme heat or cold, or if high winds are present.\nSet up ladder so that a person cannot come within 6 meters of overhead power lines.\nAdditional controls for fixed/extension ladders:\nLadder erected at an angle of 75 degrees (1 in 4 rule)\nLadder must extend at least one meter (or three rungs) beyond the step-off platform.\nNever place top of ladder against fragile surfaces such as plastic guttering or glazing.\nWhere possible set up against an approved ladder bracket.\nThe top of the ladder must be secured to the structure as soon as practical by lashing onto the ladder stiles.\nAnother person must be used to ‘foot’ the ladder while it is being secured at the top.\nIf it is not practicable to secure the ladder at the top, it must be ‘footed’ at the base by another person with both hands on the stiles to prevent any movement or overturn of the ladder.\nWhere the top of the ladder is supported against a pole or tree, or the like, it should be fitted with a pole chain, strap or hoop."], ["Ascend the ladder", "Slip and fall\nLadder turnover / fall\nOverloading / ladder failure\nHand injury", "Prior to getting on ladder, the user must ensure that their shoes are free of any material such as mud or grease that may cause them to slip.\nUsers must wear fully enclosed, slip-resistant footwear.\nAlways face the ladder and maintain three points of contact at all times.\nKeep both hands free to grip the ladder.\nPerson to ascend the ladder one rung at a time.\nNever climb beyond the top three rungs\nOnly one person on ladder at any one time.\nConsider wearing gloves."], ["Convey tools and equipment up/down ladder", "Overbalance\nFall\nFalling objects", "Controls as per Step 7 in addition to:\nTool lanyards, tool belt/pouches, shoulder bag, backpack or haul bags used to convey tools and equipment and keep hands free.\nHaul using bucket and rope technique once on work platform.\nEstablish an adequate drop zone around the ladder with information signage."], ["Work from ladder", "Overreaching / overbalancing\nFall from height\nFalling objects\nLadder failure", "Keep ladder close to work. Descend and reposition ladder closer to task if out of reach.\nRemain centred between the ladder stiles.\nAlways maintain three points of contact.\nWork with both feet positioned on one rung.\nDo not attempt to ‘walk’ or move ladder while a person is on the ladder.\nIf task cannot be accessed safely using a ladder, retreat and notify supervisor\nWhere possible use of platform ladder is preferred.\nDo not work above two meters without appropriate fall prevention or protection such as scaffolding, platform ladder with at least 270 degree protection, enclosed ladder, EWP or a harness & lanyard system attached to a rated anchor point.\nNever tread on the top three rungs.\nOnly light-duty, short term work to be carried out from a ladder.\nUse tool lanyards to secure tools to the person.\nEstablish an adequate drop zone below the elevated position with information signage.\nDo not use tools that require a high degree of leverage of force.\nDo not undertake ‘hotwork’ such as welding, oxy cutting or grinding while on ladder."], ["Descend the ladder", "As per Step 7", "As per Step 7"], ["Demobilise the ladder", "As per Step 3", "Controls as per Step 3 in addition to:\nCarefully lower ladder in a controlled fashion. Use two people if necessary.\nRemove all barricading, signposting and guarding once work area has been cleared, to reinstate access ways and return to existing condition"], ["Store the ladder", "Damage to ladder\nUnauthorised use", "Store ladder according to manufacturer’s recommendation. If no recommendation is provided, store horizontally on hooks or bench at waist height.\nEnsure ladder is stored in a secure location to prevent unauthorised use and/or damage."]] });

const TEMPLATES = { classA: TPL_CLASS_A, classB: TPL_CLASS_B, classBU: TPL_CLASS_BU, failed: TPL_FAILED, dcu: TPL_DCU, enclosure: TPL_ENCLOSURE, acm: TPL_ACM, loa: TPL_LOA, f5a: TPL_F5A, swms1: TPL_SWMS1, swms4: TPL_SWMS4 };
const TEMPLATE_ORDER = ["classA", "classB", "classBU", "failed", "dcu", "enclosure", "acm", "loa", "f5a", "swms1", "swms4"];
