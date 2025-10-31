const MedicalDataStorage = artifacts.require("MedicalDataStorage");

contract("MedicalDataStorage", (accounts) => {
  let medicalStorage;
  const admin = accounts[0];
  const doctor = accounts[1];
  const patient = accounts[2];

  beforeEach(async () => {
    medicalStorage = await MedicalDataStorage.new({ from: admin });
  });

  it("should authorize a doctor", async () => {
    await medicalStorage.authorizeDoctor(doctor, { from: admin });
    const isAuthorized = await medicalStorage.authorizedDoctors(doctor);
    assert.equal(isAuthorized, true, "Doctor should be authorized");
  });

  it("should add a medical record", async () => {
    await medicalStorage.authorizeDoctor(doctor, { from: admin });
    await medicalStorage.addMedicalRecord(patient, "QmHash123", { from: doctor });
    
    const record = await medicalStorage.records(1);
    assert.equal(record.patient, patient, "Patient address should match");
    assert.equal(record.doctor, doctor, "Doctor address should match");
    assert.equal(record.dataHash, "QmHash123", "Data hash should match");
  });

  it("should get patient records", async () => {
    await medicalStorage.authorizeDoctor(doctor, { from: admin });
    await medicalStorage.addMedicalRecord(patient, "QmHash123", { from: doctor });
    
    const patientRecords = await medicalStorage.getPatientRecords(patient);
    assert.equal(patientRecords.length, 1, "Should have one record");
    assert.equal(patientRecords[0].toNumber(), 1, "Record ID should be 1");
  });
});