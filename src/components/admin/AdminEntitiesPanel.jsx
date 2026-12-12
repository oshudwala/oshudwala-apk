import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Plus,
  Search,
  Power,
  Edit3,
  Trash2,
  X,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const ENTITY_TABS = [
  { key: 'clinics', label: 'Clinics' },
  { key: 'doctors', label: 'Doctors' },
  { key: 'pharmacies', label: 'Pharmacies' },
  { key: 'riders', label: 'Riders' },
  { key: 'locations', label: 'Locations' },
  { key: 'patients', label: 'Patients' },
];

const VEHICLE_TYPES = ['Bike', 'Scooter', 'Bicycle', 'EV'];

export default function AdminEntitiesPanel({ initialTab = 'clinics' }) {
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [pharmacies, setPharmacies] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [riders, setRiders] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);

  // Create / Edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    ownerName: '',
    ownerEmail: '',
    ownerPassword: '',
    phone: '',
    line1: '',
    locationId: '',
    licenseNumber: '',
    gstin: '',
    registrationNumber: '',
    qualifications: '',
    experienceYears: '5',
    specializationId: '',
    vehicleType: 'Bike',
    vehicleNumber: '',
    city: '',
    area: '',
    state: 'West Bengal',
    pincode: '',
    roleName: 'PATIENT',
  });

  useEffect(() => {
    if (initialTab && ENTITY_TABS.some((t) => t.key === initialTab)) {
      setTab(initialTab);
    }
  }, [initialTab]);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [ph, docs, specs, rid, locs, usrs] = await Promise.all([
        adminWorkspaceApi.getPharmacies().catch(() => []),
        adminWorkspaceApi.getDoctors().catch(() => []),
        adminWorkspaceApi.getSpecializations().catch(() => []),
        adminWorkspaceApi.getRiders().catch(() => []),
        adminWorkspaceApi.getLocations().catch(() => []),
        adminWorkspaceApi.getUsers().catch(() => []),
      ]);
      setPharmacies(ph);
      setDoctors(docs);
      setSpecializations(specs);
      setRiders(rid);
      setLocations(locs);
      setUsers(usrs);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      name: '',
      ownerName: '',
      ownerEmail: '',
      ownerPassword: '',
      phone: '',
      line1: '',
      locationId: locations[0]?.id || '',
      licenseNumber: '',
      gstin: '',
      registrationNumber: '',
      qualifications: 'MBBS',
      experienceYears: '5',
      specializationId: specializations[0]?.id || '',
      vehicleType: 'Bike',
      vehicleNumber: '',
      city: '',
      area: '',
      state: 'West Bengal',
      pincode: '',
      roleName: 'PATIENT',
    });
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name || item.fullName || '',
      ownerName: item.owner?.fullName || '',
      ownerEmail: item.email || item.user?.email || '',
      ownerPassword: '',
      phone: item.phone || item.user?.phone || '',
      line1: item.line1 || '',
      locationId: item.locationId || locations[0]?.id || '',
      licenseNumber: item.licenseNumber || '',
      gstin: item.gstin || '',
      registrationNumber: item.registrationNumber || '',
      qualifications: item.qualifications || '',
      experienceYears: String(item.experienceYears ?? 0),
      specializationId:
        item.specializations?.[0]?.specializationId || specializations[0]?.id || '',
      vehicleType: item.vehicleType || 'Bike',
      vehicleNumber: item.vehicleNumber || '',
      city: item.city || item.location?.city || '',
      area: item.area || '',
      state: item.state || item.location?.state || 'West Bengal',
      pincode: item.pincode || item.location?.pincode || '',
      roleName: item.role?.name || item.role || 'PATIENT',
    });
    setModalVisible(true);
  };

  const activeList = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [];
    if (tab === 'pharmacies') list = pharmacies.filter((p) => p.hasMedicineService !== false);
    else if (tab === 'clinics') list = pharmacies.filter((p) => p.hasClinicService);
    else if (tab === 'doctors') list = doctors;
    else if (tab === 'riders') list = riders;
    else if (tab === 'locations') list = locations;
    else if (tab === 'patients') {
      list = users.filter(
        (u) => String(u.role?.name || u.role || '').toUpperCase() === 'PATIENT'
      );
    }

    if (!q) return list;
    return list.filter((it) => {
      const hay = [
        it.name,
        it.fullName,
        it.phone,
        it.email,
        it.city,
        it.area,
        it.pincode,
        it.registrationNumber,
        it.vehicleNumber,
        it.role?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tab, search, pharmacies, doctors, riders, locations, users]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editingItem) {
        if (tab === 'pharmacies' || tab === 'clinics') {
          if (!form.name.trim() || !form.phone.trim() || !form.line1.trim()) {
            Alert.alert('Missing Fields', 'Name, 10-digit phone and street address are required.');
            setSaving(false);
            return;
          }
          const cleanPin = form.pincode.trim();
          const updatePayload = {
            name: form.name.trim(),
            phone: form.phone.trim(),
            ...(form.ownerEmail.trim() ? { email: form.ownerEmail.trim() } : { email: null }),
            line1: form.line1.trim(),
            ...(form.city.trim() ? { city: form.city.trim() } : {}),
            ...(form.state.trim() ? { state: form.state.trim() } : {}),
            ...(/^[0-9]{6}$/.test(cleanPin) ? { pincode: cleanPin } : {}),
            licenseNumber: form.licenseNumber.trim() || null,
            gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : null,
            ...(form.locationId ? { locationId: form.locationId } : {}),
          };
          await adminWorkspaceApi.updatePharmacy(editingItem.id, updatePayload);
        } else if (tab === 'doctors') {
          await adminWorkspaceApi.updateDoctor(editingItem.id, {
            fullName: form.name.trim(),
            phone: form.phone.trim() || undefined,
            email: form.ownerEmail.trim() || undefined,
            registrationNumber: form.registrationNumber.trim() || undefined,
            qualifications: form.qualifications.trim() || undefined,
            experienceYears: Number(form.experienceYears || 0),
            ...(form.specializationId ? { specializationIds: [form.specializationId] } : {}),
          });
        } else if (tab === 'riders') {
          await adminWorkspaceApi.updateRider(editingItem.id, {
            fullName: form.name.trim(),
            phone: form.phone.trim() || undefined,
            email: form.ownerEmail.trim() || undefined,
            vehicleType: form.vehicleType.trim() || undefined,
            vehicleNumber: form.vehicleNumber.trim() || undefined,
            licenseNumber: form.licenseNumber.trim() || undefined,
          });
        } else if (tab === 'locations') {
          await adminWorkspaceApi.updateLocation(editingItem.id, {
            city: form.city.trim(),
            area: form.area.trim() || null,
            state: form.state.trim(),
            pincode: form.pincode.trim(),
          });
        }
        setModalVisible(false);
        await loadAll(true);
        Alert.alert('Updated', 'Record saved successfully.');
        return;
      }

      if (tab === 'pharmacies' || tab === 'clinics') {
        const locId = form.locationId || locations[0]?.id;
        if (!form.name || !form.ownerName || !form.ownerEmail || !form.ownerPassword || !form.phone || !locId) {
          Alert.alert('Missing Fields', 'Fill name, owner, email, password, phone & location.');
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createPharmacyOrClinic({
          name: form.name.trim(),
          ownerName: form.ownerName.trim(),
          ownerEmail: form.ownerEmail.trim(),
          ownerPassword: form.ownerPassword,
          phone: form.phone.trim(),
          locationId: locId,
          line1: form.line1.trim() || 'Main Road',
          licenseNumber: form.licenseNumber.trim() || undefined,
          gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : undefined,
          hasMedicineService: tab === 'pharmacies',
          hasClinicService: tab === 'clinics',
        });
      } else if (tab === 'doctors') {
        const specId = form.specializationId || specializations[0]?.id;
        if (!form.name || !form.registrationNumber || (!form.phone && !form.ownerEmail) || !specId) {
          Alert.alert('Missing Fields', 'Fill full name, medical reg #, phone/email & specialization.');
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createDoctor({
          fullName: form.name.trim(),
          phone: form.phone.trim() || undefined,
          email: form.ownerEmail.trim() || undefined,
          registrationNumber: form.registrationNumber.trim(),
          qualifications: form.qualifications.trim() || 'MBBS',
          experienceYears: Number(form.experienceYears || 5),
          specializationIds: [specId],
          isVerified: true,
        });
      } else if (tab === 'riders') {
        if (!form.name || !form.phone || !form.ownerEmail || !form.ownerPassword) {
          Alert.alert('Missing Fields', 'Fill name, phone, email & password.');
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createRider({
          fullName: form.name.trim(),
          phone: form.phone.trim(),
          email: form.ownerEmail.trim(),
          password: form.ownerPassword,
          vehicleType: form.vehicleType || 'Bike',
          vehicleNumber: form.vehicleNumber || undefined,
          licenseNumber: form.licenseNumber.trim() || undefined,
        });
      } else if (tab === 'locations') {
        if (!form.city || !form.state || !form.pincode) {
          Alert.alert('Missing Fields', 'Fill city, state & 6-digit PIN.');
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createLocation({
          city: form.city.trim(),
          area: form.area.trim() || undefined,
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          country: 'India',
        });
      }
      setModalVisible(false);
      await loadAll(true);
      Alert.alert('Created', 'New entity saved to database.');
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePharmacyStatus = async (item) => {
    try {
      const next = item.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await adminWorkspaceApi.updatePharmacyAdmin(item.id, { status: next });
      await loadAll(true);
    } catch (err) {
      Alert.alert('Failed', err?.response?.data?.message || err?.message);
    }
  };

  const handleDelete = (item) => {
    Alert.alert('Confirm Delete', `Remove "${item.name || item.fullName || item.city}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            if (tab === 'pharmacies' || tab === 'clinics') {
              await adminWorkspaceApi.deletePharmacy(item.id);
            } else if (tab === 'riders') {
              await adminWorkspaceApi.deleteRider(item.id, item.userId);
            } else if (tab === 'locations') {
              await adminWorkspaceApi.deleteLocation(item.id);
            } else if (tab === 'patients') {
              await adminWorkspaceApi.deleteUser(item.id);
            }
            await loadAll(true);
          } catch (err) {
            Alert.alert('Delete Failed', err?.response?.data?.message || err?.message);
          }
        },
      },
    ]);
  };

  const renderCard = (item) => {
    if (tab === 'pharmacies' || tab === 'clinics') {
      const isDeactive = item.status === 'SUSPENDED' || item.status === 'DEACTIVATED';
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.name}</Text>
              <Text style={styles.sub}>
                {item.phone} • {item.location?.city || item.city || item.line1}
              </Text>
              {item.licenseNumber ? (
                <Text style={styles.sub}>License: {item.licenseNumber}</Text>
              ) : null}
            </View>
            <StatusBadge status={isDeactive ? 'DEACTIVE' : item.status || 'ACTIVE'} />
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => openEditModal(item)} style={styles.pillBtn}>
              <Edit3 size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleTogglePharmacyStatus(item)}
              style={styles.pillBtn}
            >
              <Power size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>
                {isDeactive ? 'Activate' : 'Deactive'}
              </Text>
            </TouchableOpacity>
            {tab === 'pharmacies' && (
              <TouchableOpacity
                onPress={() =>
                  adminWorkspaceApi.makePrimaryPharmacy(item.id).then(() => loadAll(true))
                }
                style={[styles.pillBtn, item.isPrimary && { backgroundColor: '#dbeafe' }]}
              >
                <Text style={[styles.pillBtnTxt, { color: '#1d4ed8' }]}>
                  {item.isPrimary ? 'Primary' : 'Make Primary'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconPillDanger}>
              <Trash2 size={13} color="#be123c" />
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (tab === 'doctors') {
      const isDocActive = item.isVerified !== false;
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Dr. {item.fullName}</Text>
              <Text style={styles.sub}>
                {item.registrationNumber || 'No Reg'} • {item.qualifications || 'MD/MBBS'}
              </Text>
              <Text style={styles.sub}>
                {item.phone || item.email || ''} • {item.pharmacies?.length || 0} clinics
              </Text>
            </View>
            <StatusBadge status={isDocActive ? 'ACTIVE' : 'DEACTIVE'} />
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => openEditModal(item)} style={styles.pillBtn}>
              <Edit3 size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                adminWorkspaceApi
                  .updateDoctor(item.id, { isVerified: !isDocActive })
                  .then(() => loadAll(true))
              }
              style={styles.pillBtn}
            >
              <Power size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>
                {isDocActive ? 'Deactive' : 'Activate'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (tab === 'riders') {
      const isRiderDeactive = item.status === 'SUSPENDED' || item.status === 'DEACTIVATED';
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.fullName}</Text>
              <Text style={styles.sub}>
                {item.phone} • {item.vehicleType} {item.vehicleNumber}
              </Text>
              {item.licenseNumber ? (
                <Text style={styles.sub}>DL: {item.licenseNumber}</Text>
              ) : null}
            </View>
            <StatusBadge status={isRiderDeactive ? 'DEACTIVE' : item.status || 'OFFLINE'} />
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => openEditModal(item)} style={styles.pillBtn}>
              <Edit3 size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                adminWorkspaceApi
                  .updateRiderStatus(item.userId, {
                    status: isRiderDeactive ? 'OFFLINE' : 'SUSPENDED',
                  })
                  .then(() => loadAll(true))
              }
              style={styles.pillBtn}
            >
              <Power size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>
                {isRiderDeactive ? 'Activate' : 'Deactive'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconPillDanger}>
              <Trash2 size={13} color="#be123c" />
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    if (tab === 'locations') {
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {item.area ? `${item.area}, ` : ''}
                {item.city}
              </Text>
              <Text style={styles.sub}>
                {item.state} • PIN {item.pincode}
              </Text>
            </View>
            <StatusBadge status={item.isActive ? 'ACTIVE' : 'DEACTIVE'} />
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => openEditModal(item)} style={styles.pillBtn}>
              <Edit3 size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                adminWorkspaceApi
                  .toggleLocationStatus(item.id, !item.isActive)
                  .then(() => loadAll(true))
              }
              style={styles.pillBtn}
            >
              <Power size={13} color="#064e3b" />
              <Text style={styles.pillBtnTxt}>
                {item.isActive ? 'Deactive' : 'Activate'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconPillDanger}>
              <Trash2 size={13} color="#be123c" />
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    const isPatientDeactive =
      item.status === 'SUSPENDED' || item.status === 'DEACTIVATED';
    return (
      <View key={item.id} style={styles.card}>
        <View style={styles.headRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{item.fullName || 'Patient'}</Text>
            <Text style={styles.sub}>
              {item.phone || 'No phone'}
              {item.email ? ` • ${item.email}` : ''}
            </Text>
          </View>
          <StatusBadge status={isPatientDeactive ? 'DEACTIVE' : item.status || 'ACTIVE'} />
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={() =>
              adminWorkspaceApi
                .updateUserAccess(
                  item.id,
                  'PATIENT',
                  isPatientDeactive ? 'ACTIVE' : 'DEACTIVATED'
                )
                .then(() => loadAll(true))
            }
            style={styles.pillBtn}
          >
            <Power size={13} color="#064e3b" />
            <Text style={styles.pillBtnTxt}>
              {isPatientDeactive ? 'Activate' : 'Deactive'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item)} style={styles.iconPillDanger}>
            <Trash2 size={13} color="#be123c" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const tabSingularLabel = useMemo(() => {
    const map = {
      clinics: 'Clinic',
      doctors: 'Doctor',
      pharmacies: 'Pharmacy',
      riders: 'Rider',
      locations: 'Location',
      patients: 'Patient',
    };
    return map[tab] || 'Entity';
  }, [tab]);

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color="#64748b" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={`Search ${tab}...`}
              placeholderTextColor="#94a3b8"
              style={styles.searchInput}
            />
          </View>
          {tab !== 'patients' && (
            <TouchableOpacity onPress={openCreateModal} style={styles.addBtn}>
              <Plus size={18} color="#ffffff" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {ENTITY_TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipTxt, active && { color: '#ffffff' }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAll(true)}
            colors={['#064e3b']}
          />
        }
      >
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#064e3b" />
          </View>
        ) : activeList.length === 0 ? (
          <Text style={styles.emptyTxt}>No records found in {tab}.</Text>
        ) : (
          activeList.map(renderCard)
        )}
      </ScrollView>

      {/* Create / Edit Entity Modal with clear field indicators */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.headRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingItem ? 'Edit' : 'Register'} {tabSingularLabel}
                </Text>
                <Text style={styles.modalSub}>
                  {editingItem
                    ? `Update details for ${editingItem.name || editingItem.fullName || editingItem.city}`
                    : `Enter required details to onboard new ${tabSingularLabel.toLowerCase()}`}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 450 }} showsVerticalScrollIndicator={false}>
              {tab === 'locations' ? (
                <>
                  <Text style={styles.fieldLbl}>City Name *</Text>
                  <TextInput
                    value={form.city}
                    onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
                    placeholder="e.g. Durgapur"
                    style={styles.input}
                  />
                  <Text style={styles.fieldLbl}>Area / Locality</Text>
                  <TextInput
                    value={form.area}
                    onChangeText={(v) => setForm((f) => ({ ...f, area: v }))}
                    placeholder="e.g. City Centre"
                    style={styles.input}
                  />
                  <Text style={styles.fieldLbl}>State *</Text>
                  <TextInput
                    value={form.state}
                    onChangeText={(v) => setForm((f) => ({ ...f, state: v }))}
                    placeholder="e.g. West Bengal"
                    style={styles.input}
                  />
                  <Text style={styles.fieldLbl}>6-Digit PIN Code *</Text>
                  <TextInput
                    value={form.pincode}
                    onChangeText={(v) => setForm((f) => ({ ...f, pincode: v }))}
                    placeholder="e.g. 713216"
                    keyboardType="numeric"
                    maxLength={6}
                    style={styles.input}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.fieldLbl}>
                    {tab === 'clinics'
                      ? 'Clinic Name *'
                      : tab === 'pharmacies'
                      ? 'Pharmacy Name *'
                      : tab === 'doctors'
                      ? 'Doctor Full Name *'
                      : tab === 'riders'
                      ? 'Rider Full Name *'
                      : 'Account Full Name *'}
                  </Text>
                  <TextInput
                    value={form.name}
                    onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                    placeholder="Enter full name"
                    style={styles.input}
                  />

                  {(tab === 'pharmacies' || tab === 'clinics') && !editingItem && (
                    <>
                      <Text style={styles.fieldLbl}>Owner / Manager Full Name *</Text>
                      <TextInput
                        value={form.ownerName}
                        onChangeText={(v) => setForm((f) => ({ ...f, ownerName: v }))}
                        placeholder="Owner name for account setup"
                        style={styles.input}
                      />
                    </>
                  )}

                  <Text style={styles.fieldLbl}>
                    10-Digit Mobile Number {tab === 'doctors' ? '(or Email)' : '*'}
                  </Text>
                  <TextInput
                    value={form.phone}
                    onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
                    placeholder="e.g. 9876543210"
                    keyboardType="phone-pad"
                    maxLength={15}
                    style={styles.input}
                  />

                  <Text style={styles.fieldLbl}>Email Address</Text>
                  <TextInput
                    value={form.ownerEmail}
                    onChangeText={(v) => setForm((f) => ({ ...f, ownerEmail: v }))}
                    placeholder="name@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={styles.input}
                  />

                  {!editingItem && tab !== 'doctors' && tab !== 'users' && (
                    <>
                      <Text style={styles.fieldLbl}>Account Password (min 8 chars) *</Text>
                      <TextInput
                        value={form.ownerPassword}
                        onChangeText={(v) => setForm((f) => ({ ...f, ownerPassword: v }))}
                        placeholder="Minimum 8 characters"
                        secureTextEntry
                        style={styles.input}
                      />
                    </>
                  )}

                  {(tab === 'pharmacies' || tab === 'clinics') && (
                    <>
                      <Text style={styles.fieldLbl}>Street Address (Line 1) *</Text>
                      <TextInput
                        value={form.line1}
                        onChangeText={(v) => setForm((f) => ({ ...f, line1: v }))}
                        placeholder="Building, street, landmark"
                        style={styles.input}
                      />

                      <View style={styles.twoCol}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>City</Text>
                          <TextInput
                            value={form.city}
                            onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
                            placeholder="City"
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 0.7 }}>
                          <Text style={styles.fieldLbl}>PIN Code</Text>
                          <TextInput
                            value={form.pincode}
                            onChangeText={(v) => setForm((f) => ({ ...f, pincode: v }))}
                            placeholder="6-digit PIN"
                            keyboardType="numeric"
                            maxLength={6}
                            style={styles.input}
                          />
                        </View>
                      </View>

                      {locations.length > 0 && (
                        <>
                          <Text style={styles.fieldLbl}>Service Location Zone</Text>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
                            {locations.map((loc) => {
                              const active = form.locationId === loc.id;
                              return (
                                <TouchableOpacity
                                  key={loc.id}
                                  onPress={() => setForm((f) => ({ ...f, locationId: loc.id }))}
                                  style={[styles.pickerChip, active && styles.pickerChipActive]}
                                >
                                  <Text style={[styles.pickerTxt, active && { color: '#ffffff' }]}>
                                    {loc.area ? `${loc.area}, ` : ''}{loc.city}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </>
                      )}

                      <View style={styles.twoCol}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>
                            {tab === 'clinics' ? 'Clinic Reg. No.' : 'Drug License No.'}
                          </Text>
                          <TextInput
                            value={form.licenseNumber}
                            onChangeText={(v) => setForm((f) => ({ ...f, licenseNumber: v }))}
                            placeholder="License / Reg No."
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>GSTIN (Optional)</Text>
                          <TextInput
                            value={form.gstin}
                            onChangeText={(v) => setForm((f) => ({ ...f, gstin: v }))}
                            placeholder="GST Number"
                            autoCapitalize="characters"
                            style={styles.input}
                          />
                        </View>
                      </View>
                    </>
                  )}

                  {tab === 'doctors' && (
                    <>
                      <Text style={styles.fieldLbl}>Medical Registration Number *</Text>
                      <TextInput
                        value={form.registrationNumber}
                        onChangeText={(v) =>
                          setForm((f) => ({ ...f, registrationNumber: v }))
                        }
                        placeholder="e.g. WBMC-12345"
                        style={styles.input}
                      />

                      <View style={styles.twoCol}>
                        <View style={{ flex: 1.3 }}>
                          <Text style={styles.fieldLbl}>Qualifications</Text>
                          <TextInput
                            value={form.qualifications}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, qualifications: v }))
                            }
                            placeholder="e.g. MBBS, MD"
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 0.7 }}>
                          <Text style={styles.fieldLbl}>Exp. (Years)</Text>
                          <TextInput
                            value={form.experienceYears}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, experienceYears: v }))
                            }
                            placeholder="5"
                            keyboardType="numeric"
                            style={styles.input}
                          />
                        </View>
                      </View>

                      {specializations.length > 0 && (
                        <>
                          <Text style={styles.fieldLbl}>Primary Specialization</Text>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
                            {specializations.map((sp) => {
                              const active = form.specializationId === sp.id;
                              return (
                                <TouchableOpacity
                                  key={sp.id}
                                  onPress={() => setForm((f) => ({ ...f, specializationId: sp.id }))}
                                  style={[styles.pickerChip, active && styles.pickerChipActive]}
                                >
                                  <Text style={[styles.pickerTxt, active && { color: '#ffffff' }]}>
                                    {sp.name}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </>
                      )}
                    </>
                  )}

                  {tab === 'riders' && (
                    <>
                      <Text style={styles.fieldLbl}>Vehicle Type</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickerRow}>
                        {VEHICLE_TYPES.map((vt) => {
                          const active = form.vehicleType === vt;
                          return (
                            <TouchableOpacity
                              key={vt}
                              onPress={() => setForm((f) => ({ ...f, vehicleType: vt }))}
                              style={[styles.pickerChip, active && styles.pickerChipActive]}
                            >
                              <Text style={[styles.pickerTxt, active && { color: '#ffffff' }]}>
                                {vt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>

                      <View style={styles.twoCol}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>Vehicle Plate Number</Text>
                          <TextInput
                            value={form.vehicleNumber}
                            onChangeText={(v) => setForm((f) => ({ ...f, vehicleNumber: v }))}
                            placeholder="e.g. WB-38-AB-1234"
                            autoCapitalize="characters"
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>Driving License No.</Text>
                          <TextInput
                            value={form.licenseNumber}
                            onChangeText={(v) => setForm((f) => ({ ...f, licenseNumber: v }))}
                            placeholder="DL Number"
                            autoCapitalize="characters"
                            style={styles.input}
                          />
                        </View>
                      </View>
                    </>
                  )}
                </>
              )}
            </ScrollView>

            <TouchableOpacity disabled={saving} onPress={handleSave} style={styles.primaryBtn}>
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnTxt}>
                  {editingItem ? 'Save Changes' : 'Save & Create'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  toolbar: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a' },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#064e3b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  chipActive: { backgroundColor: '#064e3b' },
  chipTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  content: { padding: 14, paddingBottom: 40, gap: 10 },
  loadingWrap: { paddingVertical: 50, alignItems: 'center' },
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  pillBtnTxt: { fontSize: 11, fontWeight: '800', color: '#064e3b' },
  iconPillDanger: {
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  modalSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  fieldLbl: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 4,
    marginTop: 2,
  },
  input: {
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 8,
    color: '#0f172a',
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  pickerRow: { gap: 6, marginBottom: 8 },
  pickerChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
  },
  pickerChipActive: { backgroundColor: '#064e3b' },
  pickerTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  primaryBtn: {
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
});
