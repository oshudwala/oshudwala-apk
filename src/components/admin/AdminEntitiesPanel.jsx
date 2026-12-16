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
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Plus,
  Search,
  Power,
  Edit3,
  Trash2,
  X,
  Camera,
  Image as ImageIcon,
  Eye,
  EyeOff,
  ChevronDown,
  Check,
  Sliders,
  Building2,
  Stethoscope,
  Store,
  Bike,
  User as UserIcon,
  MapPin,
  AlertCircle,
} from 'lucide-react-native';
import StatusBadge from '../workspace/StatusBadge';
import MultiSpecializationDropdown, {
  extractSpecializationNames,
} from './MultiSpecializationDropdown';
import adminWorkspaceApi from '../../services/api/adminWorkspace.api';

const ENTITY_TABS = [
  { key: 'clinics', label: 'Clinics' },
  { key: 'doctors', label: 'Doctors' },
  { key: 'pharmacies', label: 'Pharmacies' },
  { key: 'riders', label: 'Riders' },
  { key: 'locations', label: 'Locations' },
  { key: 'patients', label: 'Patients' },
];

const VEHICLE_TYPES = ['Motorcycle', 'Scooter', 'Bike', 'Bicycle', 'EV'];

const INITIAL_FORM = {
  name: '',
  ownerName: '',
  ownerEmail: '',
  ownerPassword: '',
  phone: '',
  imageUrl: '',
  line1: '',
  locationId: '',
  licenseNumber: '',
  gstin: '',
  pharmacyCode: '',
  hasClinicService: false,
  hasMedicineService: true,
  registrationNumber: '',
  qualifications: 'MBBS',
  experienceYears: '5',
  consultationFee: '',
  specializations: [],
  vehicleType: 'Motorcycle',
  vehicleNumber: '',
  city: '',
  area: '',
  state: 'West Bengal',
  pincode: '',
  roleName: 'PATIENT',
};

const cleanDigits = (val) => String(val || '').replace(/[^0-9]/g, '');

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
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (initialTab && ENTITY_TABS.some((t) => t.key === initialTab)) {
      setTab(initialTab);
    }
  }, [initialTab]);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const imageMaps = await adminWorkspaceApi.getImageMaps().catch(() => ({
        doctorImages: {},
        facilityImages: {},
        riderImages: {},
      }));
      const [ph, docs, specs, rid, locs, usrs] = await Promise.all([
        adminWorkspaceApi.getPharmacies(imageMaps.facilityImages).catch(() => []),
        adminWorkspaceApi.getDoctors(imageMaps.doctorImages).catch(() => []),
        adminWorkspaceApi.getSpecializations().catch(() => []),
        adminWorkspaceApi.getRiders(imageMaps.riderImages).catch(() => []),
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

  // Duplicate phone / email warning across all database users & profiles
  const credentialConflict = useMemo(() => {
    if (!modalVisible || tab === 'locations' || tab === 'patients') return '';
    const checkPhone = cleanDigits(form.phone);
    const checkEmail = String(form.ownerEmail || '').trim().toLowerCase();
    const origPhone = editingItem
      ? cleanDigits(editingItem.phone || editingItem.user?.phone)
      : '';
    const origEmail = editingItem
      ? String(editingItem.email || editingItem.user?.email || '').trim().toLowerCase()
      : '';
    const excludeId = editingItem?.id;
    const excludeUserId = editingItem?.userId || editingItem?.user?.id;

    if (checkPhone.length >= 10 && checkPhone !== origPhone) {
      const phoneUsed =
        users.some(
          (u) =>
            u.id !== excludeId &&
            u.id !== excludeUserId &&
            cleanDigits(u.phone) === checkPhone
        ) ||
        doctors.some(
          (d) => d.id !== excludeId && cleanDigits(d.phone) === checkPhone
        ) ||
        pharmacies.some(
          (p) => p.id !== excludeId && cleanDigits(p.phone) === checkPhone
        ) ||
        riders.some(
          (r) =>
            r.id !== excludeId &&
            r.userId !== excludeUserId &&
            cleanDigits(r.phone) === checkPhone
        );
      if (phoneUsed) return 'Phone number is already registered to another profile.';
    }

    if (checkEmail && checkEmail.includes('@') && checkEmail !== origEmail) {
      const emailUsed =
        users.some(
          (u) =>
            u.id !== excludeId &&
            u.id !== excludeUserId &&
            String(u.email || '').trim().toLowerCase() === checkEmail
        ) ||
        doctors.some(
          (d) =>
            d.id !== excludeId &&
            String(d.email || '').trim().toLowerCase() === checkEmail
        ) ||
        pharmacies.some(
          (p) =>
            p.id !== excludeId &&
            String(p.email || '').trim().toLowerCase() === checkEmail
        ) ||
        riders.some(
          (r) =>
            r.id !== excludeId &&
            r.userId !== excludeUserId &&
            String(r.email || '').trim().toLowerCase() === checkEmail
        );
      if (emailUsed) return 'Email address is already registered to another profile.';
    }

    return '';
  }, [modalVisible, tab, form.phone, form.ownerEmail, editingItem, users, doctors, pharmacies, riders]);

  const openCreateModal = () => {
    setEditingItem(null);
    setShowPassword(false);
    const defaultLoc = locations.find((l) => l.isActive !== false) || locations[0];
    setForm({
      ...INITIAL_FORM,
      locationId: defaultLoc?.id || '',
      city: defaultLoc?.city || '',
      state: defaultLoc?.state || 'West Bengal',
      pincode: defaultLoc?.pincode || '',
      hasClinicService: tab === 'clinics',
      hasMedicineService: tab === 'pharmacies',
      specializations: [],
    });
    setModalVisible(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setShowPassword(false);
    const extractedSpecs = tab === 'doctors' ? extractSpecializationNames(item) : [];
    const feePaise =
      item.consultationFeePaise ?? item.pharmacies?.[0]?.consultationFeePaise ?? 0;
    setForm({
      ...INITIAL_FORM,
      name: item.name || item.fullName || '',
      ownerName: item.owner?.fullName || '',
      ownerEmail: item.email || item.user?.email || '',
      ownerPassword: '',
      phone: item.phone || item.user?.phone || '',
      imageUrl: item.imageUrl || item.logoUrl || item.user?.avatarUrl || '',
      line1: item.line1 || '',
      locationId: item.locationId || locations[0]?.id || '',
      licenseNumber: item.licenseNumber || '',
      gstin: item.gstin || '',
      pharmacyCode: item.pharmacyCode || '',
      hasClinicService:
        item.hasClinicService !== undefined
          ? Boolean(item.hasClinicService)
          : tab === 'clinics',
      hasMedicineService:
        item.hasMedicineService !== undefined
          ? Boolean(item.hasMedicineService)
          : tab === 'pharmacies',
      registrationNumber: item.registrationNumber || '',
      qualifications: item.qualifications || '',
      experienceYears:
        item.experienceYears !== undefined && item.experienceYears !== null
          ? String(item.experienceYears)
          : '',
      consultationFee: feePaise > 0 ? String(Math.round(Number(feePaise) / 100)) : '',
      specializations: extractedSpecs,
      vehicleType: item.vehicleType || 'Motorcycle',
      vehicleNumber: item.vehicleNumber || '',
      city: item.city || item.location?.city || '',
      area: item.area || '',
      state: item.state || item.location?.state || 'West Bengal',
      pincode: item.pincode || item.location?.pincode || '',
      roleName: item.role?.name || item.role || 'PATIENT',
    });
    setModalVisible(true);
  };

  const handlePickEntityImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Gallery access is needed to upload a photo.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setUploadingImage(true);
      const folder =
        tab === 'doctors'
          ? 'doctors'
          : tab === 'riders'
          ? 'riders'
          : 'general';
      const uploadedUrl = await adminWorkspaceApi.uploadImage(
        asset.uri,
        folder,
        form.name || tabSingularLabel.toLowerCase()
      );
      if (uploadedUrl) {
        setForm((f) => ({ ...f, imageUrl: uploadedUrl }));
      }
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        err?.response?.data?.message || err?.message || 'Could not upload image'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateSpecialization = async (name) => {
    const created = await adminWorkspaceApi.createSpecialization(name);
    if (created?.id) {
      setSpecializations((prev) => {
        if (
          prev.some(
            (s) => String(s.name || '').toLowerCase() === String(created.name || '').toLowerCase()
          )
        ) {
          return prev;
        }
        return [...prev, created];
      });
    }
    return created;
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
      const specNames = extractSpecializationNames(it).join(' ');
      const hay = [
        it.name,
        it.fullName,
        it.phone,
        it.email,
        it.city,
        it.area,
        it.pincode,
        it.pharmacyCode,
        it.registrationNumber,
        it.vehicleNumber,
        specNames,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [tab, search, pharmacies, doctors, riders, locations, users]);

  const handleSave = async () => {
    if (uploadingImage) {
      Alert.alert('Please Wait', 'Profile image is still uploading.');
      return;
    }
    if (credentialConflict) {
      Alert.alert('Duplicate Credentials', credentialConflict);
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        if (tab === 'pharmacies' || tab === 'clinics') {
          if (!form.name.trim()) {
            Alert.alert('Missing Field', 'Facility name is required.');
            setSaving(false);
            return;
          }
          if (!form.hasClinicService && !form.hasMedicineService) {
            Alert.alert(
              'Service Required',
              'Enable at least one service (Clinic Access or Pharmacy Access).'
            );
            setSaving(false);
            return;
          }
          await adminWorkspaceApi.updatePharmacy(editingItem.id, {
            userId: editingItem.ownerId || editingItem.registeredById || editingItem.userId,
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.ownerEmail.trim(),
            line1: form.line1.trim() || undefined,
            locationId: form.locationId || undefined,
            licenseNumber: form.licenseNumber.trim(),
            gstin: form.gstin.trim(),
            pharmacyCode: form.pharmacyCode.trim(),
            hasClinicService: Boolean(form.hasClinicService),
            hasMedicineService: Boolean(form.hasMedicineService),
            imageUrl: form.imageUrl,
          });
        } else if (tab === 'doctors') {
          if (!form.name.trim()) {
            Alert.alert('Missing Field', 'Doctor full name is required.');
            setSaving(false);
            return;
          }
          if (!form.specializations || form.specializations.length === 0) {
            Alert.alert('Missing Specialization', 'Select or add at least one specialization.');
            setSaving(false);
            return;
          }
          await adminWorkspaceApi.updateDoctor(
            editingItem.id,
            {
              userId: editingItem.userId,
              fullName: form.name.trim(),
              phone: form.phone.trim(),
              email: form.ownerEmail.trim(),
              registrationNumber: form.registrationNumber.trim(),
              qualifications: form.qualifications.trim(),
              experienceYears: form.experienceYears,
              consultationFee: form.consultationFee,
              specializations: form.specializations,
              imageUrl: form.imageUrl,
            },
            specializations
          );
        } else if (tab === 'riders') {
          if (!form.name.trim()) {
            Alert.alert('Missing Field', 'Rider full name is required.');
            setSaving(false);
            return;
          }
          await adminWorkspaceApi.updateRider(editingItem.id, {
            userId: editingItem.userId,
            fullName: form.name.trim(),
            phone: form.phone.trim(),
            email: form.ownerEmail.trim(),
            vehicleType: form.vehicleType,
            vehicleNumber: form.vehicleNumber.trim(),
            licenseNumber: form.licenseNumber.trim(),
            imageUrl: form.imageUrl,
          });
        } else if (tab === 'locations') {
          await adminWorkspaceApi.updateLocation(editingItem.id, {
            city: form.city.trim(),
            area: form.area.trim() || undefined,
            state: form.state.trim(),
            pincode: form.pincode.trim(),
          });
        }

        setModalVisible(false);
        await loadAll(true);
        Alert.alert('Updated', 'Changes saved to database.');
        return;
      }

      // ---- Create Mode ----
      if (tab === 'pharmacies' || tab === 'clinics') {
        const locId = form.locationId || locations[0]?.id;
        const phoneDigits = cleanDigits(form.phone);
        if (
          !form.name.trim() ||
          !form.ownerName.trim() ||
          !form.ownerEmail.trim() ||
          form.ownerPassword.length < 8 ||
          phoneDigits.length < 10 ||
          !locId
        ) {
          Alert.alert(
            'Missing Fields',
            'Fill facility name, owner name, email, 8+ char password, 10-digit phone & service location.'
          );
          setSaving(false);
          return;
        }
        if (!form.hasClinicService && !form.hasMedicineService) {
          Alert.alert(
            'Service Required',
            'Enable at least one service (Clinic Access or Pharmacy Access).'
          );
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createPharmacyOrClinic({
          name: form.name.trim(),
          ownerName: form.ownerName.trim(),
          ownerEmail: form.ownerEmail.trim(),
          ownerPassword: form.ownerPassword,
          phone: phoneDigits,
          locationId: locId,
          line1: form.line1.trim() || 'Main Road',
          licenseNumber: form.licenseNumber.trim() || undefined,
          gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : undefined,
          pharmacyCode: form.pharmacyCode.trim() || undefined,
          hasMedicineService: Boolean(form.hasMedicineService),
          hasClinicService: Boolean(form.hasClinicService),
          imageUrl: form.imageUrl || undefined,
        });
      } else if (tab === 'doctors') {
        const phoneDigits = cleanDigits(form.phone);
        if (!form.name.trim() || (phoneDigits.length < 10 && !form.ownerEmail.trim())) {
          Alert.alert(
            'Missing Fields',
            'Fill doctor full name and a 10-digit mobile number (or email).'
          );
          setSaving(false);
          return;
        }
        if (form.ownerPassword && form.ownerPassword.length > 0 && form.ownerPassword.length < 8) {
          Alert.alert('Weak Password', 'Account password must be at least 8 characters.');
          setSaving(false);
          return;
        }
        if (!form.specializations || form.specializations.length === 0) {
          Alert.alert(
            'Missing Specialization',
            'Select at least one specialization from the dropdown or add a new one.'
          );
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createDoctor(
          {
            fullName: form.name.trim(),
            phone: phoneDigits || undefined,
            email: form.ownerEmail.trim() || undefined,
            password: form.ownerPassword || undefined,
            registrationNumber: form.registrationNumber.trim() || undefined,
            qualifications: form.qualifications.trim() || 'MBBS',
            experienceYears: form.experienceYears,
            consultationFee: form.consultationFee,
            specializations: form.specializations,
            imageUrl: form.imageUrl || undefined,
            isVerified: true,
          },
          specializations
        );
      } else if (tab === 'riders') {
        const phoneDigits = cleanDigits(form.phone);
        if (!form.name.trim() || phoneDigits.length < 10) {
          Alert.alert('Missing Fields', 'Fill rider full name and 10-digit mobile number.');
          setSaving(false);
          return;
        }
        if (form.ownerPassword && form.ownerPassword.length > 0 && form.ownerPassword.length < 8) {
          Alert.alert('Weak Password', 'Password must be at least 8 characters.');
          setSaving(false);
          return;
        }
        await adminWorkspaceApi.createRider({
          fullName: form.name.trim(),
          phone: phoneDigits,
          email: form.ownerEmail.trim() || undefined,
          password: form.ownerPassword || 'Rider123',
          vehicleType: form.vehicleType || 'Motorcycle',
          vehicleNumber: form.vehicleNumber.trim() || undefined,
          licenseNumber: form.licenseNumber.trim() || undefined,
          imageUrl: form.imageUrl || undefined,
        });
      } else if (tab === 'locations') {
        if (!form.city.trim() || !form.state.trim() || !/^[0-9]{6}$/.test(form.pincode.trim())) {
          Alert.alert('Missing Fields', 'Fill city, state & valid 6-digit PIN.');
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
      Alert.alert('Created', 'New profile saved to database.');
    } catch (err) {
      Alert.alert('Save Failed', err?.response?.data?.message || err?.message || 'Request failed');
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

  const renderAvatar = (uri, IconComponent) => (
    <View style={styles.avatarBox}>
      {uri ? (
        <Image source={{ uri }} style={styles.avatarImg} resizeMode="cover" />
      ) : (
        <IconComponent size={20} color="#064e3b" />
      )}
    </View>
  );

  const renderCard = (item) => {
    if (tab === 'pharmacies' || tab === 'clinics') {
      const isDeactive = item.status === 'SUSPENDED' || item.status === 'DEACTIVATED';
      const IconComp = tab === 'clinics' ? Building2 : Store;
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            {renderAvatar(item.imageUrl || item.logoUrl, IconComp)}
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.pharmacyCode ? (
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeTxt}>ID: {item.pharmacyCode}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.sub} numberOfLines={1}>
                {item.phone} • {item.location?.city || item.city || item.line1}
              </Text>
              <View style={styles.serviceMiniRow}>
                {item.hasClinicService ? (
                  <View style={styles.serviceTag}>
                    <Text style={styles.serviceTagTxt}>Clinic OPD</Text>
                  </View>
                ) : null}
                {item.hasMedicineService !== false ? (
                  <View style={styles.serviceTag}>
                    <Text style={styles.serviceTagTxt}>Pharmacy</Text>
                  </View>
                ) : null}
                {item.licenseNumber ? (
                  <Text style={styles.sub}>Lic: {item.licenseNumber}</Text>
                ) : null}
              </View>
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
      const specNames = extractSpecializationNames(item);
      const feePaise =
        item.consultationFeePaise ?? item.pharmacies?.[0]?.consultationFeePaise ?? 0;
      return (
        <View key={item.id} style={styles.card}>
          <View style={styles.headRow}>
            {renderAvatar(item.imageUrl || item.user?.avatarUrl, Stethoscope)}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                Dr. {item.fullName}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {[
                  specNames.join(', ') || 'Doctor',
                  item.qualifications || 'MBBS',
                  item.registrationNumber ? `Reg: ${item.registrationNumber}` : '',
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {item.phone || item.email || '—'}
                {feePaise > 0 ? ` • ₹${Math.round(Number(feePaise) / 100)}` : ''}
                {` • ${item.pharmacies?.length || 0} clinics`}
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
            {renderAvatar(item.imageUrl, Bike)}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.fullName}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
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
            <View style={styles.avatarBox}>
              <MapPin size={18} color="#064e3b" />
            </View>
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
          {renderAvatar(item.avatarUrl, UserIcon)}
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

  const selectedLocationObj = useMemo(
    () => locations.find((l) => l.id === form.locationId) || null,
    [locations, form.locationId]
  );

  const photoLabel =
    tab === 'clinics'
      ? 'Clinic / Facility Photo'
      : tab === 'doctors'
      ? 'Doctor Profile Photo'
      : tab === 'pharmacies'
      ? 'Pharmacy Storefront / Logo'
      : 'Rider Profile Photo';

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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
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

      {/* Create / Edit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            {/* Sticky Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingItem ? `Edit ${tabSingularLabel}` : `Register New ${tabSingularLabel}`}
                </Text>
                <Text style={styles.modalSub}>
                  {editingItem
                    ? `Update profile & database settings for ${editingItem.name || editingItem.fullName || editingItem.city}`
                    : `Complete details below to onboard this ${tabSingularLabel.toLowerCase()} into Oshud Wala`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {tab === 'locations' ? (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionTitle}>SERVICE ZONE DETAILS</Text>
                  <Text style={styles.fieldLbl}>City Name *</Text>
                  <TextInput
                    value={form.city}
                    onChangeText={(v) => setForm((f) => ({ ...f, city: v }))}
                    placeholder="e.g. Durgapur"
                    placeholderTextColor="#94a3b8"
                    style={styles.input}
                  />
                  <Text style={styles.fieldLbl}>Area / Locality</Text>
                  <TextInput
                    value={form.area}
                    onChangeText={(v) => setForm((f) => ({ ...f, area: v }))}
                    placeholder="e.g. City Centre"
                    placeholderTextColor="#94a3b8"
                    style={styles.input}
                  />
                  <View style={styles.twoCol}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLbl}>State *</Text>
                      <TextInput
                        value={form.state}
                        onChangeText={(v) => setForm((f) => ({ ...f, state: v }))}
                        placeholder="West Bengal"
                        placeholderTextColor="#94a3b8"
                        style={styles.input}
                      />
                    </View>
                    <View style={{ flex: 0.8 }}>
                      <Text style={styles.fieldLbl}>6-Digit PIN *</Text>
                      <TextInput
                        value={form.pincode}
                        onChangeText={(v) => setForm((f) => ({ ...f, pincode: v }))}
                        placeholder="713216"
                        placeholderTextColor="#94a3b8"
                        keyboardType="numeric"
                        maxLength={6}
                        style={styles.input}
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <>
                  {/* 1. Profile Image Section (Clinics, Doctors, Pharmacies, Riders) */}
                  <View style={styles.photoCard}>
                    <TouchableOpacity
                      onPress={handlePickEntityImage}
                      disabled={uploadingImage}
                      activeOpacity={0.85}
                      style={styles.photoPreview}
                    >
                      {uploadingImage ? (
                        <ActivityIndicator size="small" color="#064e3b" />
                      ) : form.imageUrl ? (
                        <Image
                          source={{ uri: form.imageUrl }}
                          style={styles.photoImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <ImageIcon size={24} color="#064e3b" />
                      )}
                      <View style={styles.camBadge}>
                        <Camera size={11} color="#ffffff" />
                      </View>
                    </TouchableOpacity>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.photoTitle}>{photoLabel}</Text>
                      <Text style={styles.photoSub}>
                        Uploaded to cloud storage & saved with profile in database
                      </Text>
                      <View style={styles.photoActions}>
                        <TouchableOpacity
                          onPress={handlePickEntityImage}
                          disabled={uploadingImage}
                          style={styles.photoBtn}
                        >
                          <Camera size={12} color="#ffffff" />
                          <Text style={styles.photoBtnTxt}>
                            {uploadingImage
                              ? 'Uploading...'
                              : form.imageUrl
                              ? 'Change Photo'
                              : 'Add Photo'}
                          </Text>
                        </TouchableOpacity>
                        {form.imageUrl ? (
                          <TouchableOpacity
                            onPress={() => setForm((f) => ({ ...f, imageUrl: '' }))}
                            style={styles.photoClearBtn}
                          >
                            <Text style={styles.photoClearTxt}>Remove</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* 2. Identity & Account Credentials */}
                  <View style={styles.sectionBox}>
                    <Text style={styles.sectionTitle}>IDENTITY & LOGIN CREDENTIALS</Text>
                    <Text style={styles.fieldLbl}>
                      {tab === 'clinics'
                        ? 'Clinic / Polyclinic Name *'
                        : tab === 'pharmacies'
                        ? 'Pharmacy / Store Name *'
                        : tab === 'doctors'
                        ? 'Doctor Full Name *'
                        : 'Rider Full Name *'}
                    </Text>
                    <TextInput
                      value={form.name}
                      onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                      placeholder={
                        tab === 'doctors'
                          ? 'e.g. Dr. Anirban Mukherjee'
                          : tab === 'riders'
                          ? 'e.g. Rahul Mondal'
                          : 'Enter full facility name'
                      }
                      placeholderTextColor="#94a3b8"
                      style={styles.input}
                    />

                    {(tab === 'pharmacies' || tab === 'clinics') && !editingItem && (
                      <>
                        <Text style={styles.fieldLbl}>
                          {tab === 'clinics' ? 'Clinic Manager Name *' : 'Owner / Manager Name *'}
                        </Text>
                        <TextInput
                          value={form.ownerName}
                          onChangeText={(v) => setForm((f) => ({ ...f, ownerName: v }))}
                          placeholder="Full name for portal account setup"
                          placeholderTextColor="#94a3b8"
                          style={styles.input}
                        />
                      </>
                    )}

                    <View style={styles.twoCol}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLbl}>
                          Mobile Number {tab === 'doctors' ? '(or Email)' : '*'}
                        </Text>
                        <TextInput
                          value={form.phone}
                          onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
                          placeholder="10-digit number"
                          placeholderTextColor="#94a3b8"
                          keyboardType="phone-pad"
                          maxLength={15}
                          style={styles.input}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLbl}>
                          Email {tab === 'pharmacies' || tab === 'clinics' ? '*' : '(Optional)'}
                        </Text>
                        <TextInput
                          value={form.ownerEmail}
                          onChangeText={(v) => setForm((f) => ({ ...f, ownerEmail: v }))}
                          placeholder="name@example.com"
                          placeholderTextColor="#94a3b8"
                          keyboardType="email-address"
                          autoCapitalize="none"
                          style={styles.input}
                        />
                      </View>
                    </View>

                    {credentialConflict ? (
                      <View style={styles.conflictBanner}>
                        <AlertCircle size={14} color="#be123c" />
                        <Text style={styles.conflictTxt}>{credentialConflict}</Text>
                      </View>
                    ) : null}

                    {!editingItem && (
                      <>
                        <Text style={styles.fieldLbl}>
                          Portal Password{' '}
                          {tab === 'pharmacies' || tab === 'clinics'
                            ? '(min 8 chars) *'
                            : '(min 8 chars, optional default)'}
                        </Text>
                        <View style={styles.passwordWrap}>
                          <TextInput
                            value={form.ownerPassword}
                            onChangeText={(v) => setForm((f) => ({ ...f, ownerPassword: v }))}
                            placeholder={
                              tab === 'doctors'
                                ? 'Defaults to Doctor123 if blank'
                                : tab === 'riders'
                                ? 'Defaults to Rider123 if blank'
                                : 'Minimum 8 characters'
                            }
                            placeholderTextColor="#94a3b8"
                            secureTextEntry={!showPassword}
                            style={styles.passwordInput}
                          />
                          <TouchableOpacity
                            onPress={() => setShowPassword((s) => !s)}
                            style={styles.eyeBtn}
                          >
                            {showPassword ? (
                              <EyeOff size={16} color="#64748b" />
                            ) : (
                              <Eye size={16} color="#64748b" />
                            )}
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>

                  {/* 3A. Pharmacies & Clinics Specific Sections */}
                  {(tab === 'pharmacies' || tab === 'clinics') && (
                    <>
                      <View style={styles.sectionBox}>
                        <Text style={styles.sectionTitle}>LOCATION & ADDRESS</Text>
                        <Text style={styles.fieldLbl}>Operational Service Location Hub *</Text>
                        <TouchableOpacity
                          onPress={() => setLocationPickerOpen(true)}
                          style={styles.dropdownTrigger}
                        >
                          <MapPin size={15} color="#064e3b" />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.dropdownTriggerTxt,
                              !selectedLocationObj && { color: '#94a3b8' },
                            ]}
                          >
                            {selectedLocationObj
                              ? `${selectedLocationObj.area ? `${selectedLocationObj.area}, ` : ''}${selectedLocationObj.city} — ${selectedLocationObj.pincode}`
                              : 'Select service location'}
                          </Text>
                          <ChevronDown size={16} color="#475569" />
                        </TouchableOpacity>

                        <Text style={styles.fieldLbl}>Street Address (Line 1)</Text>
                        <TextInput
                          value={form.line1}
                          onChangeText={(v) => setForm((f) => ({ ...f, line1: v }))}
                          placeholder="Building, street, landmark"
                          placeholderTextColor="#94a3b8"
                          style={styles.input}
                        />
                      </View>

                      <View style={styles.sectionBox}>
                        <Text style={styles.sectionTitle}>LICENSING & IDENTIFIERS</Text>
                        <View style={styles.twoCol}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fieldLbl}>
                              {tab === 'clinics'
                                ? 'Clinic Reg. No. (Optional)'
                                : 'Drug License No. (Optional)'}
                            </Text>
                            <TextInput
                              value={form.licenseNumber}
                              onChangeText={(v) => setForm((f) => ({ ...f, licenseNumber: v }))}
                              placeholder="License / Reg No."
                              placeholderTextColor="#94a3b8"
                              style={styles.input}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fieldLbl}>GSTIN (Optional)</Text>
                            <TextInput
                              value={form.gstin}
                              onChangeText={(v) =>
                                setForm((f) => ({ ...f, gstin: v.toUpperCase() }))
                              }
                              placeholder="19AABCU9603R1ZM"
                              placeholderTextColor="#94a3b8"
                              autoCapitalize="characters"
                              maxLength={30}
                              style={styles.input}
                            />
                          </View>
                        </View>

                        {(tab === 'pharmacies' || form.hasMedicineService) && (
                          <>
                            <Text style={styles.fieldLbl}>Pharmacy ID (Optional)</Text>
                            <TextInput
                              value={form.pharmacyCode}
                              onChangeText={(v) => setForm((f) => ({ ...f, pharmacyCode: v }))}
                              placeholder="Store / Pharmacy Code (e.g. OW-PHM-01)"
                              placeholderTextColor="#94a3b8"
                              maxLength={60}
                              style={styles.input}
                            />
                          </>
                        )}
                      </View>

                      {/* Facility Services Configuration (Matches WebApp) */}
                      <View style={styles.servicesBox}>
                        <View style={styles.servicesHeader}>
                          <Sliders size={14} color="#065f46" />
                          <Text style={styles.servicesTitle}>Facility Services Configuration</Text>
                        </View>
                        <Text style={styles.servicesSub}>
                          Configure enabled services. A facility can provide both clinic OPD chambers and medicine dispensing simultaneously.
                        </Text>
                        <View style={styles.twoCol}>
                          <TouchableOpacity
                            onPress={() =>
                              setForm((f) => ({ ...f, hasClinicService: !f.hasClinicService }))
                            }
                            activeOpacity={0.85}
                            style={[
                              styles.serviceToggleCard,
                              form.hasClinicService && styles.serviceToggleCardActive,
                            ]}
                          >
                            <View
                              style={[
                                styles.toggleCheckbox,
                                form.hasClinicService && styles.toggleCheckboxActive,
                              ]}
                            >
                              {form.hasClinicService && (
                                <Check size={11} color="#ffffff" strokeWidth={3} />
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.serviceCardTitle}>Clinic Access</Text>
                              <Text style={styles.serviceCardDesc}>
                                Doctor OPD & appointments
                              </Text>
                            </View>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() =>
                              setForm((f) => ({
                                ...f,
                                hasMedicineService: !f.hasMedicineService,
                              }))
                            }
                            activeOpacity={0.85}
                            style={[
                              styles.serviceToggleCard,
                              form.hasMedicineService && styles.serviceToggleCardActive,
                            ]}
                          >
                            <View
                              style={[
                                styles.toggleCheckbox,
                                form.hasMedicineService && styles.toggleCheckboxActive,
                              ]}
                            >
                              {form.hasMedicineService && (
                                <Check size={11} color="#ffffff" strokeWidth={3} />
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.serviceCardTitle}>Pharmacy Access</Text>
                              <Text style={styles.serviceCardDesc}>
                                Rx upload & medicine orders
                              </Text>
                            </View>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </>
                  )}

                  {/* 3B. Doctors Specific Section */}
                  {tab === 'doctors' && (
                    <View style={styles.sectionBox}>
                      <Text style={styles.sectionTitle}>CLINICAL PROFILE & CREDENTIALS</Text>

                      <MultiSpecializationDropdown
                        label="Specializations *"
                        selectedNames={form.specializations}
                        availableSpecializations={specializations}
                        onChange={(names) =>
                          setForm((f) => ({ ...f, specializations: names }))
                        }
                        onCreateSpecialization={handleCreateSpecialization}
                      />

                      <Text style={styles.fieldLbl}>Qualifications & Degrees</Text>
                      <TextInput
                        value={form.qualifications}
                        onChangeText={(v) => setForm((f) => ({ ...f, qualifications: v }))}
                        placeholder="e.g. MBBS, MD (Medicine)"
                        placeholderTextColor="#94a3b8"
                        style={styles.input}
                      />

                      <Text style={styles.fieldLbl}>
                        Medical Registration Number (Optional)
                      </Text>
                      <TextInput
                        value={form.registrationNumber}
                        onChangeText={(v) => setForm((f) => ({ ...f, registrationNumber: v }))}
                        placeholder="e.g. WBMC-88412 (Optional)"
                        placeholderTextColor="#94a3b8"
                        style={styles.input}
                      />

                      <View style={styles.twoCol}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>Experience (Yrs)</Text>
                          <TextInput
                            value={form.experienceYears}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, experienceYears: v }))
                            }
                            placeholder="5"
                            placeholderTextColor="#94a3b8"
                            keyboardType="numeric"
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>Consult Fee (₹)</Text>
                          <TextInput
                            value={form.consultationFee}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, consultationFee: v }))
                            }
                            placeholder="e.g. 500"
                            placeholderTextColor="#94a3b8"
                            keyboardType="numeric"
                            style={styles.input}
                          />
                        </View>
                      </View>
                    </View>
                  )}

                  {/* 3C. Riders Specific Section */}
                  {tab === 'riders' && (
                    <View style={styles.sectionBox}>
                      <Text style={styles.sectionTitle}>FLEET & LICENSE DETAILS</Text>
                      <Text style={styles.fieldLbl}>Vehicle Type</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.pickerRow}
                      >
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
                          <Text style={styles.fieldLbl}>Vehicle Number</Text>
                          <TextInput
                            value={form.vehicleNumber}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, vehicleNumber: v.toUpperCase() }))
                            }
                            placeholder="WB-40-AB-1234"
                            placeholderTextColor="#94a3b8"
                            autoCapitalize="characters"
                            style={styles.input}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLbl}>Driving License No.</Text>
                          <TextInput
                            value={form.licenseNumber}
                            onChangeText={(v) =>
                              setForm((f) => ({ ...f, licenseNumber: v.toUpperCase() }))
                            }
                            placeholder="DL Number"
                            placeholderTextColor="#94a3b8"
                            autoCapitalize="characters"
                            style={styles.input}
                          />
                        </View>
                      </View>
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            {/* Sticky Footer Actions */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.cancelBtn}
                disabled={saving}
              >
                <Text style={styles.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving || uploadingImage}
                onPress={handleSave}
                style={[styles.primaryBtn, (saving || uploadingImage) && { opacity: 0.7 }]}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnTxt}>
                    {editingItem ? 'Save Changes' : `Save & Add ${tabSingularLabel}`}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Location Hub Dropdown Modal */}
      <Modal
        visible={locationPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLocationPickerOpen(false)}
      >
        <View style={styles.locBackdrop}>
          <View style={styles.locCard}>
            <View style={styles.headRow}>
              <Text style={styles.modalTitle}>Select Service Location Hub</Text>
              <TouchableOpacity
                onPress={() => setLocationPickerOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={16} color="#475569" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              {locations.length === 0 ? (
                <Text style={styles.emptyTxt}>No locations added yet. Create one in Locations tab.</Text>
              ) : (
                locations.map((loc) => {
                  const active = form.locationId === loc.id;
                  return (
                    <TouchableOpacity
                      key={loc.id}
                      onPress={() => {
                        setForm((f) => ({ ...f, locationId: loc.id }));
                        setLocationPickerOpen(false);
                      }}
                      style={[styles.locOption, active && styles.locOptionActive]}
                    >
                      <MapPin size={15} color={active ? '#064e3b' : '#64748b'} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.locName, active && { color: '#064e3b' }]}>
                          {loc.area ? `${loc.area}, ` : ''}
                          {loc.city}
                        </Text>
                        <Text style={styles.locSub}>
                          {loc.state} • PIN {loc.pincode}
                        </Text>
                      </View>
                      {active && <Check size={16} color="#064e3b" />}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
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
  emptyTxt: { textAlign: 'center', color: '#64748b', marginTop: 30, fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 44, height: 44 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { fontSize: 14, fontWeight: '800', color: '#0f172a', flexShrink: 1 },
  codeBadge: {
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  codeBadgeTxt: { fontSize: 10, fontWeight: '700', color: '#334155' },
  sub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  serviceMiniRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4, alignItems: 'center' },
  serviceTag: {
    backgroundColor: '#ecfdf5',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  serviceTagTxt: { fontSize: 9, fontWeight: '800', color: '#065f46' },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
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
    backgroundColor: 'rgba(15,23,42,0.58)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#f8fafc',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  modalSub: { fontSize: 11, color: '#64748b', marginTop: 2 },
  modalScroll: { maxHeight: 520 },
  modalScrollContent: { padding: 14, gap: 12, paddingBottom: 20 },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d1fae5',
  },
  photoPreview: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: '#ecfdf5',
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: 72, height: 72 },
  camBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#064e3b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  photoTitle: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  photoSub: { fontSize: 10, color: '#64748b', marginTop: 2 },
  photoActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  photoBtnTxt: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  photoClearBtn: {
    backgroundColor: '#ffe4e6',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  photoClearTxt: { color: '#be123c', fontSize: 11, fontWeight: '700' },
  sectionBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#065f46',
    marginBottom: 10,
  },
  fieldLbl: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 5,
    marginTop: 2,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 10,
    color: '#0f172a',
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 11,
    marginBottom: 6,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
  },
  eyeBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  conflictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  conflictTxt: { flex: 1, fontSize: 11, fontWeight: '700', color: '#be123c' },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  dropdownTriggerTxt: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0f172a' },
  servicesBox: {
    backgroundColor: '#ecfdf5',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    gap: 6,
  },
  servicesHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  servicesTitle: { fontSize: 12, fontWeight: '900', color: '#064e3b' },
  servicesSub: { fontSize: 10, color: '#047857', marginBottom: 4 },
  serviceToggleCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  serviceToggleCardActive: {
    borderColor: '#059669',
    backgroundColor: '#ffffff',
  },
  toggleCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  toggleCheckboxActive: {
    backgroundColor: '#064e3b',
    borderColor: '#064e3b',
  },
  serviceCardTitle: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  serviceCardDesc: { fontSize: 10, color: '#64748b', marginTop: 1 },
  twoCol: { flexDirection: 'row', gap: 8 },
  pickerRow: { gap: 6, marginBottom: 10 },
  pickerChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  pickerChipActive: { backgroundColor: '#064e3b', borderColor: '#064e3b' },
  pickerTxt: { fontSize: 11, fontWeight: '700', color: '#475569' },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  cancelBtn: {
    flex: 0.42,
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelBtnTxt: { color: '#334155', fontSize: 13, fontWeight: '800' },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#064e3b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnTxt: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  locBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  locCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  locOptionActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#10b981',
  },
  locName: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  locSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
});
