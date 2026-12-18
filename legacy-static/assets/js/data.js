/* ============================================================
   LifeLane AI — Simulated demo data
   All values are fictional and intended for prototype demos.
   ============================================================ */
window.LL_DATA = (function () {
  const patient = {
    name: 'Ravi Kumar',
    age: 45,
    gender: 'Male',
    blood: 'O+',
    emergency: 'Heart Attack',
    priority: 'Critical',
    symptoms: 'Severe chest pain radiating to the left arm, shortness of breath, sweating and nausea. Patient is conscious and responsive.',
    notes: 'Known hypertension. No known drug allergies. Family history of cardiac disease. On aspirin 75mg daily.',
    vitals: { bp: '150/95', hr: '112 bpm', spo2: '94%', temp: '98.6°F' }
  };

  const ambulance = {
    id: 'AMB-104',
    unit: 'Unit 12',
    driver: 'Suresh M.',
    speed: 72,
    distance: 18.4,
    eta: 14,
    duration: '06:42',
    gps: '13.0850° N, 80.2101° E',
    location: 'Poonamallee High Road, Chennai',
    route: 'Route A',
    traffic: 'Medium',
    status: 'En route'
  };

  const hospital = {
    name: 'Apollo Hospital',
    area: 'Greams Road, Chennai',
    distance: '18.4 km',
    eta: 14,
    icu: '3 beds available',
    ventilator: '4 available',
    er: 'Ready',
    doctor: 'Dr. Arjun',
    specialty: 'Cardiologist',
    nurse: 'Priya',
    blood: 'O+ · 4 units',
    ot: 'Available',
    readiness: 92
  };

  const junctions = [
    { id: 1, name: 'Anna Nagar Signal', short: 'Anna Nagar', distance: '4.2 km', eta: '3 min', traffic: 'Heavy', signal: 'GREEN', clearance: 'CLEARANCE ACTIVE', status: 'active', corridor: 'Corridor A-12' },
    { id: 2, name: 'Koyambedu Junction', short: 'Koyambedu', distance: '8.6 km', eta: '7 min', traffic: 'Medium', signal: 'AMBER', clearance: 'PREPARING', status: 'preparing', corridor: 'Corridor B-04' },
    { id: 3, name: 'Vadapalani Signal', short: 'Vadapalani', distance: '12.9 km', eta: '11 min', traffic: 'Low', signal: 'GREEN', clearance: 'NORMAL', status: 'normal', corridor: 'Corridor C-08' }
  ];

  const roles = [
    { id: 'ambulance', label: 'Ambulance Driver', short: 'Driver', icon: 'ambulance', email: 'driver@lifelane.ai', home: 'ambulance.html' },
    { id: 'traffic', label: 'Traffic Officer', short: 'Traffic', icon: 'traffic', email: 'traffic@lifelane.ai', home: 'traffic.html' },
    { id: 'hospital', label: 'Hospital Staff', short: 'Hospital', icon: 'hospital', email: 'hospital@lifelane.ai', home: 'hospital.html' },
    { id: 'doctor', label: 'Doctor', short: 'Doctor', icon: 'stethoscope', email: 'doctor@lifelane.ai', home: 'doctor.html' },
    { id: 'nurse', label: 'Nurse', short: 'Nurse', icon: 'nurse', email: 'nurse@lifelane.ai', home: 'nurse.html' },
    { id: 'admin', label: 'Admin', short: 'Admin', icon: 'shield', email: 'admin@lifelane.ai', home: 'admin.html' }
  ];

  const notifications = [
    { id: 'n1', type: 'ambulance', icon: 'ambulance', tone: 'red', title: 'Ambulance approaching — Anna Nagar Signal', body: 'AMB-104 (Ravi Kumar · Critical) is 4 minutes away. Priority corridor requested on Corridor A-12.', time: '2 min ago', severity: 'Critical', group: 'Today', read: false },
    { id: 'n2', type: 'traffic', icon: 'traffic', tone: 'green', title: 'Traffic clearance activated', body: 'Priority signal GREEN at Anna Nagar Signal. Junction cleared for AMB-104. Officer: Insp. Ramesh K.', time: '3 min ago', severity: 'Cleared', group: 'Today', read: false },
    { id: 'n3', type: 'hospital', icon: 'hospital', tone: 'amber', title: 'Hospital preparation required', body: 'Apollo Hospital ER must be ready for a critical cardiac patient in 12 minutes. Cardiac Bay 2 reserved.', time: '5 min ago', severity: 'High', group: 'Today', read: false },
    { id: 'n4', type: 'doctor', icon: 'stethoscope', tone: 'blue', title: 'Doctor assigned — Dr. Arjun', body: 'Cardiologist Dr. Arjun has accepted the incoming cardiac emergency. Interventional team on standby.', time: '7 min ago', severity: 'Info', group: 'Today', read: false },
    { id: 'n5', type: 'nurse', icon: 'nurse', tone: 'violet', title: 'Nurse assigned — Priya S.', body: 'Emergency nurse Priya S. assigned to Cardiac Bay 2. Preparation checklist in progress (3 of 5 complete).', time: '8 min ago', severity: 'Info', group: 'Today', read: true },
    { id: 'n6', type: 'icu', icon: 'bed', tone: 'green', title: 'ICU bed prepared', body: 'ICU Bed 07 is clean, staffed and ventilator-ready. Confirmed by hospital command at Apollo Hospital.', time: '9 min ago', severity: 'Ready', group: 'Today', read: true },
    { id: 'n7', type: 'ambulance', icon: 'siren', tone: 'red', title: 'Emergency trip started — EMG-2026-1042', body: 'AMB-104 dispatched for Ravi Kumar (45, Heart Attack) to Apollo Hospital. GPS tracking activated.', time: '22 min ago', severity: 'Critical', group: 'Today', read: true },
    { id: 'n8', type: 'traffic', icon: 'traffic', tone: 'amber', title: 'Congestion detected ahead', body: 'Heavy congestion detected on Poonamallee High Road near Koyambedu. AI rerouted via Route A to save 8 minutes.', time: '24 min ago', severity: 'Warning', group: 'Today', read: true },
    { id: 'n9', type: 'system', icon: 'shield', tone: 'blue', title: 'Signal grid sync completed', body: '142 of 146 traffic signals synchronized with LifeLane AI. 4 signals operating on manual mode.', time: '1 hr ago', severity: 'Info', group: 'Earlier', read: true },
    { id: 'n10', type: 'hospital', icon: 'hospital', tone: 'green', title: 'Patient handover completed', body: 'Emergency EMG-2026-1038 handed over at MIOT Hospital. Total response time: 21 minutes. Outcome: Stable.', time: '2 hr ago', severity: 'Complete', group: 'Earlier', read: true },
    { id: 'n11', type: 'traffic', icon: 'route', tone: 'green', title: 'Priority corridor restored to normal', body: 'Koyambedu Junction returned to adaptive signal mode after AMB-098 cleared the corridor.', time: '3 hr ago', severity: 'Cleared', group: 'Earlier', read: true },
    { id: 'n12', type: 'system', icon: 'activity', tone: 'amber', title: 'Ventilator availability low — Fortis Malar', body: 'Fortis Malar reports only 1 ventilator available. Consider routing respiratory emergencies to Apollo or Kauvery.', time: '4 hr ago', severity: 'Warning', group: 'Earlier', read: true }
  ];

  const hospitalRows = [
    { name: 'Apollo Hospital', area: 'Greams Road', icu: 3, icuTotal: 24, doctors: '18/22', nurses: '41/48', vents: '4/18', er: '2/6', readiness: 92, status: 'Ready' },
    { name: 'MIOT International', area: 'Manapakkam', icu: 6, icuTotal: 32, doctors: '21/26', nurses: '52/60', vents: '7/22', er: '3/8', readiness: 86, status: 'Ready' },
    { name: 'Fortis Malar', area: 'Adyar', icu: 1, icuTotal: 18, doctors: '12/18', nurses: '30/42', vents: '1/12', er: '1/4', readiness: 64, status: 'Busy' },
    { name: 'Kauvery Hospital', area: 'Alwarpet', icu: 9, icuTotal: 28, doctors: '24/28', nurses: '47/54', vents: '9/20', er: '4/7', readiness: 95, status: 'Ready' },
    { name: 'Sri Ramachandra', area: 'Porur', icu: 4, icuTotal: 26, doctors: '19/24', nurses: '44/52', vents: '6/16', er: '2/6', readiness: 78, status: 'Ready' }
  ];

  const liveAmbulances = [
    { id: 'AMB-104', patient: 'Ravi Kumar', crew: 'Suresh M.', location: 'Poonamallee Rd', destination: 'Apollo Hospital', eta: '14 min', priority: 'Critical', status: 'En route' },
    { id: 'AMB-112', patient: 'Meena S.', crew: 'Karthik R.', location: 'OMR — Perungudi', destination: 'Kauvery Hospital', eta: '6 min', priority: 'High', status: 'En route' },
    { id: 'AMB-098', patient: 'Arun P.', crew: 'Vimal K.', location: 'Anna Salai', destination: 'MIOT International', eta: '3 min', priority: 'Medium', status: 'Arriving' },
    { id: 'AMB-121', patient: 'Fatima R.', crew: 'Dinesh B.', location: 'T. Nagar', destination: 'Apollo Hospital', eta: '19 min', priority: 'High', status: 'En route' },
    { id: 'AMB-087', patient: '—', crew: 'Raja S.', location: 'Base — Egmore', destination: 'Standby', eta: '—', priority: 'Low', status: 'Available' }
  ];

  const historyBase = [
    ['EMG-2026-1042', 'Ravi Kumar', 'AMB-104', 'Heart Attack', 'Apollo Hospital', '10:02', '10:27', '25m 14s', '3m 12s', 'Active'],
    ['EMG-2026-1041', 'Meena S.', 'AMB-112', 'Accident', 'Kauvery Hospital', '09:41', '10:02', '21m 08s', '2m 05s', 'Completed'],
    ['EMG-2026-1040', 'Arun P.', 'AMB-098', 'Stroke', 'MIOT International', '09:18', '09:36', '18m 42s', '1m 48s', 'Completed'],
    ['EMG-2026-1039', 'Fatima R.', 'AMB-121', 'Respiratory', 'Apollo Hospital', '08:55', '09:15', '20m 22s', '4m 10s', 'Completed'],
    ['EMG-2026-1038', 'Vikram J.', 'AMB-087', 'Trauma', 'Fortis Malar', '08:24', '08:45', '21m 03s', '5m 30s', 'Completed'],
    ['EMG-2026-1037', 'Lakshmi N.', 'AMB-109', 'Heart Attack', 'Kauvery Hospital', '07:58', '08:16', '18m 11s', '2m 44s', 'Completed'],
    ['EMG-2026-1036', 'Sanjay K.', 'AMB-114', 'Accident', 'Sri Ramachandra', '07:32', '07:57', '25m 36s', '6m 12s', 'Completed'],
    ['EMG-2026-1035', 'Ayesha M.', 'AMB-101', 'Other', 'Apollo Hospital', '06:50', '07:09', '19m 04s', '1m 36s', 'Completed'],
    ['EMG-2026-1034', 'Rahul V.', 'AMB-117', 'Trauma', 'MIOT International', '06:21', '06:48', '27m 14s', '7m 02s', 'Completed'],
    ['EMG-2026-1033', 'Divya R.', 'AMB-092', 'Respiratory', 'Kauvery Hospital', '05:44', '06:01', '17m 28s', '1m 22s', 'Completed'],
    ['EMG-2026-1032', 'Naveen T.', 'AMB-104', 'Stroke', 'Apollo Hospital', '02 Dec 22:10', '22:31', '21m 05s', '3m 51s', 'Completed'],
    ['EMG-2026-1031', 'Priya D.', 'AMB-112', 'Heart Attack', 'Fortis Malar', '02 Dec 21:36', '21:58', '22m 40s', '4m 18s', 'Completed'],
    ['EMG-2026-1030', 'Kumar S.', 'AMB-098', 'Accident', 'Sri Ramachandra', '02 Dec 20:52', '21:17', '25m 12s', '6m 40s', 'Completed'],
    ['EMG-2026-1029', 'Anita G.', 'AMB-121', 'Other', 'MIOT International', '02 Dec 19:44', '20:01', '17m 36s', '1m 10s', 'Completed'],
    ['EMG-2026-1028', 'Suresh B.', 'AMB-087', 'Trauma', 'Apollo Hospital', '02 Dec 18:20', '18:49', '29m 18s', '8m 24s', 'Completed'],
    ['EMG-2026-1027', 'Kavya M.', 'AMB-109', 'Respiratory', 'Kauvery Hospital', '02 Dec 17:03', '17:22', '19m 44s', '2m 58s', 'Completed'],
    ['EMG-2026-1026', 'Ashwin R.', 'AMB-114', 'Heart Attack', 'Fortis Malar', '01 Dec 23:12', '23:34', '22m 02s', '4m 02s', 'Completed'],
    ['EMG-2026-1025', 'Bhavna K.', 'AMB-101', 'Accident', 'MIOT International', '01 Dec 22:40', '23:02', '21m 50s', '3m 26s', 'Completed'],
    ['EMG-2026-1024', 'Ravi Shankar', 'AMB-117', 'Stroke', 'Apollo Hospital', '01 Dec 21:15', '21:38', '23m 16s', '5m 08s', 'Completed'],
    ['EMG-2026-1023', 'Gopal V.', 'AMB-092', 'Other', 'Sri Ramachandra', '01 Dec 20:02', '20:24', '22m 12s', '4m 44s', 'Completed'],
    ['EMG-2026-1022', 'Nithya S.', 'AMB-104', 'Trauma', 'Kauvery Hospital', '01 Dec 18:48', '19:07', '19m 20s', '2m 14s', 'Cancelled'],
    ['EMG-2026-1021', 'Mohan L.', 'AMB-112', 'Respiratory', 'Apollo Hospital', '30 Nov 16:31', '16:50', '18m 44s', '1m 58s', 'Completed'],
    ['EMG-2026-1020', 'Deepa A.', 'AMB-098', 'Heart Attack', 'MIOT International', '30 Nov 15:10', '15:33', '23m 08s', '4m 36s', 'Completed'],
    ['EMG-2026-1019', 'Harish P.', 'AMB-121', 'Accident', 'Fortis Malar', '30 Nov 13:56', '14:22', '26m 02s', '7m 12s', 'Completed']
  ];

  const history = historyBase.map(function (r) {
    return { id: r[0], patient: r[1], ambulance: r[2], type: r[3], hospital: r[4], start: r[5], arrival: r[6], total: r[7], delay: r[8], status: r[9] };
  });

  const analytics = {
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    volume: [6, 8, 7, 11, 9, 12, 10],
    etaAccuracy: [88, 90, 91, 89, 93, 94, 94.2],
    travelTime: [17.2, 16.8, 16.4, 17.0, 16.2, 15.9, 16.3],
    clearance: [2.8, 2.6, 2.7, 2.4, 2.3, 2.2, 2.3],
    prepTime: [6.8, 6.5, 6.4, 6.2, 6.1, 6.0, 6.1],
    delayReduction: [12, 16, 19, 24, 27, 30, 31.8],
    improvement: [8, 11, 14, 17, 19, 21, 22.4]
  };

  const kpis = {
    activeAmbulances: { value: 12, trend: '+2', label: 'Active Ambulances', sub: '4 transporting · 1 arriving' },
    activeEmergencies: { value: 3, trend: '1 critical', label: 'Active Emergencies', sub: '1 critical · 2 high priority' },
    hospitals: { value: 18, trend: '+1', label: 'Hospitals Connected', sub: '16 online · 2 degraded' },
    signals: { value: 146, trend: '97%', label: 'Traffic Signals', sub: '142 online · 4 manual' },
    patients: { value: 87, trend: '+12%', label: 'Patients Today', sub: 'vs. 78 yesterday' },
    response: { value: '8:42', trend: '−12%', label: 'Avg Response Time', sub: 'target under 10 minutes' }
  };

  return {
    patient, ambulance, hospital, junctions, roles, notifications,
    hospitalRows, liveAmbulances, history, analytics, kpis,
    notificationTypes: [
      { id: 'all', label: 'All alerts' },
      { id: 'ambulance', label: 'Ambulance' },
      { id: 'traffic', label: 'Traffic' },
      { id: 'hospital', label: 'Hospital' },
      { id: 'doctor', label: 'Doctor' },
      { id: 'nurse', label: 'Nurse' },
      { id: 'system', label: 'System' }
    ]
  };
})();
