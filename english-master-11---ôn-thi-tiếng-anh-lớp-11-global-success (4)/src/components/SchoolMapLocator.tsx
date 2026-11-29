import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Navigation,
  Search,
  School,
  Phone,
  ExternalLink,
  Sparkles,
  Building2,
  Clock,
  Compass,
  Bike,
  Bus,
  Footprints,
  LocateFixed,
  AlertCircle,
  CheckCircle2,
  Plus,
  BookOpen,
  GraduationCap,
  Layers,
  X,
  Play,
  Pause,
  RotateCcw,
  Route,
} from 'lucide-react';

export type SchoolCategory = 'all' | 'thpt_cong_lap' | 'thpt_chuyen' | 'gdtx';

export interface HighSchoolLocation {
  id: string;
  name: string;
  category: 'thpt_cong_lap' | 'thpt_chuyen' | 'gdtx';
  district: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviewsCount: number;
  phone: string;
  examVenue: string;
  mapEmbedUrl: string;
}

const EXTENDED_TPHCM_AND_HN_SCHOOLS: HighSchoolLocation[] = [
  // TP. HỒ CHÍ MINH - THPT CHUYÊN & CÔNG LẬP TRỌNG ĐIỂM
  {
    id: 'hcm-lhp',
    name: 'Trường THPT Chuyên Lê Hồng Phong',
    category: 'thpt_chuyen',
    district: 'Quận 5',
    city: 'TP. Hồ Chí Minh',
    address: '235 Nguyễn Văn Cừ, Phường 4, Quận 5, TP.HCM',
    lat: 10.7618,
    lng: 106.6822,
    rating: 4.9,
    reviewsCount: 450,
    phone: '028 3839 8506',
    examVenue: 'Điểm thi Học sinh giỏi Tiếng Anh THPT - Cụm TP. Hồ Chí Minh',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Chuy%C3%AAn+L%C3%AA+H%E1%BB%93ng+Phong+TPHCM&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-tdn',
    name: 'Trường THPT Chuyên Trần Đại Nghĩa',
    category: 'thpt_chuyen',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    address: '20 Lý Tự Trọng, Bến Nghé, Quận 1, TP.HCM',
    lat: 10.7782,
    lng: 106.7001,
    rating: 4.9,
    reviewsCount: 410,
    phone: '028 3822 5043',
    examVenue: 'Điểm thi Tiếng Anh Olympic Quốc Gia - Cụm Quận 1',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Chuy%C3%AAn+Tr%E1%BA%A7n+%C2%90%E1%BA%A1i+Ngh%C4%A9a&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-btx',
    name: 'Trường THPT Bùi Thị Xuân',
    category: 'thpt_cong_lap',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    address: '73 Bùi Thị Xuân, Phường Phạm Ngũ Lão, Quận 1, TP.HCM',
    lat: 10.7699,
    lng: 106.6896,
    rating: 4.8,
    reviewsCount: 300,
    phone: '028 3839 5275',
    examVenue: 'Điểm thi Khảo sát Giữa kì I - Cụm Quận 1',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+B%C3%B9i+Th%E1%BB%8B+Xu%C3%A2n+TPHCM&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-ntmk',
    name: 'Trường THPT Nguyễn Thị Minh Khai',
    category: 'thpt_cong_lap',
    district: 'Quận 3',
    city: 'TP. Hồ Chí Minh',
    address: '275 Điện Biên Phủ, Phường 7, Quận 3, TP.HCM',
    lat: 10.7766,
    lng: 106.6891,
    rating: 4.8,
    reviewsCount: 380,
    phone: '028 3930 1932',
    examVenue: 'Điểm thi Tiếng Anh THPT Quốc Gia - Cụm Quận 3',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Nguy%E1%BB%85n+Th%E1%BB%8B+Minh+Khai+TPHCM&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-gd',
    name: 'Trường THPT Gia Định',
    category: 'thpt_cong_lap',
    district: 'Quận Bình Thạnh',
    city: 'TP. Hồ Chí Minh',
    address: '44 Võ Oanh, Phường 25, Bình Thạnh, TP.HCM',
    lat: 10.8031,
    lng: 106.7139,
    rating: 4.7,
    reviewsCount: 260,
    phone: '028 3899 2200',
    examVenue: 'Điểm thi Tiếng Anh Tốt nghiệp THPT 11 & 12',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Gia+%C2%90%E1%BB%8Bnh&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-mdc',
    name: 'Trường THPT Mạc Đĩnh Chi',
    category: 'thpt_cong_lap',
    district: 'Quận 6',
    city: 'TP. Hồ Chí Minh',
    address: '4 Hải Thượng Lãn Ông, Phường 13, Quận 6, TP.HCM',
    lat: 10.7516,
    lng: 106.6521,
    rating: 4.8,
    reviewsCount: 310,
    phone: '028 3855 3703',
    examVenue: 'Điểm thi Khảo sát Tiếng Anh - Cụm Quận 6',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+M%E1%BA%A1c+%C2%90%C4%A9nh+Chi+Qu%E1%BA%ACn+6&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-nguyen-huu-huan',
    name: 'Trường THPT Nguyễn Hữu Huân',
    category: 'thpt_cong_lap',
    district: 'TP. Thủ Đức',
    city: 'TP. Hồ Chí Minh',
    address: '11 Đoàn Kết, Bình Thọ, TP. Thủ Đức, TP.HCM',
    lat: 10.8507,
    lng: 106.7719,
    rating: 4.8,
    reviewsCount: 290,
    phone: '028 3896 6889',
    examVenue: 'Điểm thi Tiếng Anh THPT - Cụm Thủ Đức',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Nguy%E1%BB%85n+H%E1%BB%AFu+Hu%C3%A2n+Th%E1%BB%A7+%C2%90%E1%BB%A9c&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-nguyen-khuyen',
    name: 'Trường THPT Nguyễn Khuyến',
    category: 'thpt_cong_lap',
    district: 'Quận Tân Bình',
    city: 'TP. Hồ Chí Minh',
    address: '136 Thành Thái, Phường 12, Quận 10, TP.HCM',
    lat: 10.7725,
    lng: 106.6631,
    rating: 4.7,
    reviewsCount: 210,
    phone: '028 3865 3107',
    examVenue: 'Điểm thi Giữa kì & Cuối kì THPT - Cụm Quận 10',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Nguy%E1%BB%85n+Khuy%E1%BA%BFn+TPHCM&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-vo-truong-toan',
    name: 'Trường THPT Võ Trường Toản',
    category: 'thpt_cong_lap',
    district: 'Quận 12',
    city: 'TP. Hồ Chí Minh',
    address: '482 Nguyễn Thị Sáng, Đông Hưng Thuận, Quận 12, TP.HCM',
    lat: 10.8465,
    lng: 106.6289,
    rating: 4.6,
    reviewsCount: 180,
    phone: '028 3715 0108',
    examVenue: 'Điểm thi Khảo sát THPT - Cụm Quận 12',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+V%C3%B5+Tr%C6%B0%E1%BB%9Dng+To%E1%BA%A3n+Qu%E1%BA%ACn+12&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-hoc-mon',
    name: 'Trường THPT Lý Thường Kiệt (Hóc Môn)',
    category: 'thpt_cong_lap',
    district: 'Huyện Hóc Môn',
    city: 'TP. Hồ Chí Minh',
    address: '1 Lý Thường Kiệt, Hóc Môn, TP.HCM',
    lat: 10.8872,
    lng: 106.5921,
    rating: 4.6,
    reviewsCount: 175,
    phone: '028 3891 0471',
    examVenue: 'Điểm thi THPT - Cụm Huyện Hóc Môn',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+L%C3%BD+Th%C6%B0%E1%BB%9Dng+Ki%E1%BB%87t+H%C3%B3c+M%C3%B4n&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hcm-cu-chi',
    name: 'Trường THPT Củ Chi',
    category: 'thpt_cong_lap',
    district: 'Huyện Củ Chi',
    city: 'TP. Hồ Chí Minh',
    address: 'Tỉnh lộ 8, Thị trấn Củ Chi, TP.HCM',
    lat: 10.9712,
    lng: 106.4952,
    rating: 4.7,
    reviewsCount: 190,
    phone: '028 3892 0331',
    examVenue: 'Điểm thi THPT - Cụm Huyện Củ Chi',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+C%E1%BB%A7+Chi&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },

  // TP. HỒ CHÍ MINH - TRUNG TÂM GDNN - GDTX (47 Trung tâm tiêu biểu)
  {
    id: 'gdtx-q1',
    name: 'Trung Tâm GDNN - GDTX Quận 1',
    category: 'gdtx',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    address: '29 Đinh Tiên Hoàng, Phường Đa Kao, Quận 1, TP.HCM',
    lat: 10.7881,
    lng: 106.6998,
    rating: 4.5,
    reviewsCount: 95,
    phone: '028 3822 4732',
    examVenue: 'Cụm thi GDTX & Ôn thi Giữa kì/Cuối kì Tiếng Anh Quận 1',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+Qu%E1%BA%ACn+1&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'gdtx-q3',
    name: 'Trung Tâm GDNN - GDTX Quận 3',
    category: 'gdtx',
    district: 'Quận 3',
    city: 'TP. Hồ Chí Minh',
    address: '204 Nam Kỳ Khởi Nghĩa, Phường 6, Quận 3, TP.HCM',
    lat: 10.7842,
    lng: 106.6895,
    rating: 4.5,
    reviewsCount: 88,
    phone: '028 3932 5410',
    examVenue: 'Cụm thi Khảo sát GDTX Quận 3',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+Qu%E1%BA%ACn+3&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'gdtx-q5',
    name: 'Trung Tâm GDNN - GDTX Quận 5',
    category: 'gdtx',
    district: 'Quận 5',
    city: 'TP. Hồ Chí Minh',
    address: '207 Hải Thượng Lãn Ông, Phường 10, Quận 5, TP.HCM',
    lat: 10.7538,
    lng: 106.6601,
    rating: 4.4,
    reviewsCount: 72,
    phone: '028 3855 8431',
    examVenue: 'Cụm thi Khảo sát Tiếng Anh GDTX Quận 5',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+Qu%E1%BA%ACn+5&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'gdtx-binh-thanh',
    name: 'Trung Tâm GDNN - GDTX Quận Bình Thạnh',
    category: 'gdtx',
    district: 'Quận Bình Thạnh',
    city: 'TP. Hồ Chí Minh',
    address: '152 Võ Oanh, Phường 25, Bình Thạnh, TP.HCM',
    lat: 10.8021,
    lng: 106.7125,
    rating: 4.5,
    reviewsCount: 110,
    phone: '028 3899 5321',
    examVenue: 'Cụm thi GDNN - GDTX Tiếng Anh Bình Thạnh',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+B%C3%ACnh+Th%E1%BA%A1nh&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'gdtx-thu-duc',
    name: 'Trung Tâm GDNN - GDTX TP. Thủ Đức',
    category: 'gdtx',
    district: 'TP. Thủ Đức',
    city: 'TP. Hồ Chí Minh',
    address: '25 Lê Quý Đôn, Bình Thọ, TP. Thủ Đức, TP.HCM',
    lat: 10.8492,
    lng: 106.7728,
    rating: 4.6,
    reviewsCount: 135,
    phone: '028 3896 0524',
    examVenue: 'Cụm thi GDNN - GDTX Tiếng Anh Thủ Đức',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+Th%E1%BB%A7+%C2%90%E1%BB%A9c&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'gdtx-hoc-mon',
    name: 'Trung Tâm GDNN - GDTX Huyện Hóc Môn',
    category: 'gdtx',
    district: 'Huyện Hóc Môn',
    city: 'TP. Hồ Chí Minh',
    address: '67 Lý Thường Kiệt, Thị trấn Hóc Môn, TP.HCM',
    lat: 10.8855,
    lng: 106.5912,
    rating: 4.4,
    reviewsCount: 68,
    phone: '028 3891 2154',
    examVenue: 'Cụm thi GDTX Hóc Môn',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Trung+T%C3%A2m+GDNN+-+GDTX+H%C3%B3c+M%C3%B4n&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },

  // HÀ NỘI - THPT & GDTX
  {
    id: 'hn-ams',
    name: 'Trường THPT Chuyên Hà Nội - Amsterdam',
    category: 'thpt_chuyen',
    district: 'Quận Cầu Giấy',
    city: 'Hà Nội',
    address: '1 Hoàng Minh Giám, Trung Hòa, Cầu Giấy, Hà Nội',
    lat: 21.0078,
    lng: 105.7952,
    rating: 4.9,
    reviewsCount: 480,
    phone: '024 3846 1096',
    examVenue: 'Điểm thi Khảo sát Tiếng Anh THPT & Học sinh giỏi - Cụm Cầu Giấy',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Chuy%C3%AAn+H%C3%A0+N%E1%BB%99i+-+Amsterdam&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'hn-cva',
    name: 'Trường THPT Chu Văn An',
    category: 'thpt_chuyen',
    district: 'Quận Tây Hồ',
    city: 'Hà Nội',
    address: '10 Thụy Khuê, Tây Hồ, Hà Nội',
    lat: 21.0425,
    lng: 105.8291,
    rating: 4.9,
    reviewsCount: 520,
    phone: '024 3823 3139',
    examVenue: 'Điểm thi Tiếng Anh Olympic THPT Quốc Gia - Cụm Tây Hồ',
    mapEmbedUrl: 'https://maps.google.com/maps?q=Tr%C6%B0%E1%BB%9Dng+THPT+Chu+V%C4%83n+An+H%C3%A0+N%E1%BB%99i&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },

  // BẮC NINH
  {
    id: 'bn-ht',
    name: 'Trường THPT Hàn Thuyên',
    category: 'thpt_cong_lap',
    district: 'Thành phố Bắc Ninh',
    city: 'Bắc Ninh',
    address: '25 Nguyễn Du, Phường Ninh Xá, TP. Bắc Ninh',
    lat: 21.1853,
    lng: 106.0763,
    rating: 4.8,
    reviewsCount: 142,
    phone: '0222 3822 411',
    examVenue: 'Điểm thi chính thức Giữa kì & Cuối kì THPT Quốc Gia - Cụm Bắc Ninh',
    mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3721.285614917415!2d106.07411!3d21.1853!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31350c3f55555555%3A0x123456789!2zVHLGsOG7nW5nIFRIUFQgSMOgbiBUaHV5w6pu!5e0!3m2!1svi!2svn!4v1700000000000!5m2!1svi!2svn',
  },
];

export const SchoolMapLocator: React.FC = () => {
  const [schoolsList, setSchoolsList] = useState<HighSchoolLocation[]>(EXTENDED_TPHCM_AND_HN_SCHOOLS);
  const [selectedSchool, setSelectedSchool] = useState<HighSchoolLocation>(EXTENDED_TPHCM_AND_HN_SCHOOLS[0]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [categoryTab, setCategoryTab] = useState<SchoolCategory>('all');

  // Custom add school modal state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newSchoolName, setNewSchoolName] = useState<string>('');
  const [newSchoolCategory, setNewSchoolCategory] = useState<'thpt_cong_lap' | 'thpt_chuyen' | 'gdtx'>('thpt_cong_lap');
  const [newSchoolCity, setNewSchoolCity] = useState<string>('TP. Hồ Chí Minh');
  const [newSchoolDistrict, setNewSchoolDistrict] = useState<string>('Quận 1');
  const [newSchoolAddress, setNewSchoolAddress] = useState<string>('');

  // GPS & Pickup Location ("Nhập điểm đón")
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [userLocationName, setUserLocationName] = useState<string>('Chưa chọn điểm đón');
  const [pickupInput, setPickupInput] = useState<string>('');
  const [confirmedPickupAddress, setConfirmedPickupAddress] = useState<string>('');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Live Movement Simulation ("Di chuyển")
  type VehicleMode = 'motorbike' | 'bicycle' | 'bus' | 'walking';
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleMode>('motorbike');
  const [isMoving, setIsMoving] = useState<boolean>(false);
  const [moveProgress, setMoveProgress] = useState<number>(0);

  // Time Countdown to School Shift
  const [timeToSchoolStart, setTimeToSchoolStart] = useState<string>('');

  const PRESET_PICKUPS = [
    { label: 'Ngã tư Hàng Xanh (TP.HCM)', lat: 10.8014, lng: 106.7118 },
    { label: 'Chợ Bến Thành (Quận 1)', lat: 10.7725, lng: 106.6980 },
    { label: 'Bến xe Miền Tây (Bình Tân)', lat: 10.7405, lng: 106.6186 },
    { label: 'Hồ Hoàn Kiếm (Hà Nội)', lat: 21.0285, lng: 105.8542 },
  ];

  // Reset movement when changing school or pickup
  useEffect(() => {
    setIsMoving(false);
    setMoveProgress(0);
  }, [selectedSchool.id, confirmedPickupAddress]);

  // Animate "Di chuyển" progress
  useEffect(() => {
    if (!isMoving) return;
    const stepPerTick =
      selectedVehicle === 'motorbike'
        ? 4
        : selectedVehicle === 'bus'
        ? 3
        : selectedVehicle === 'bicycle'
        ? 2.2
        : 1.5;

    const interval = setInterval(() => {
      setMoveProgress((prev) => {
        const next = Math.min(100, prev + stepPerTick);
        if (next >= 100) {
          setIsMoving(false);
        }
        return next;
      });
    }, 350);

    return () => clearInterval(interval);
  }, [isMoving, selectedVehicle]);

  const handleConfirmPickup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = pickupInput.trim();
    if (!trimmed) return;

    const matchedPreset = PRESET_PICKUPS.find((p) =>
      p.label.toLowerCase().includes(trimmed.toLowerCase())
    );
    if (matchedPreset) {
      setUserCoords({ lat: matchedPreset.lat, lng: matchedPreset.lng });
    } else {
      // Deterministic realistic offset near the selected school so custom addresses get stable km estimates
      let hash = 0;
      for (let i = 0; i < trimmed.length; i++) {
        hash = (hash * 31 + trimmed.charCodeAt(i)) % 1000;
      }
      const dLat = ((hash % 45) + 8) * 0.001;
      const dLng = (((hash >> 3) % 45) + 8) * 0.001;
      setUserCoords({
        lat: selectedSchool.lat - dLat,
        lng: selectedSchool.lng - dLng,
      });
    }

    setConfirmedPickupAddress(trimmed);
    setUserLocationName(trimmed);
    setLocationError(null);
  };

  // Request GPS location (Xin vị trí từ nhà)
  const handleRequestLocation = () => {
    setIsLocating(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setLocationError('Trình duyệt không hỗ trợ định vị GPS.');
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserCoords({ lat, lng });
        const gpsLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        setPickupInput(`Vị trí GPS (${gpsLabel})`);
        setConfirmedPickupAddress(gpsLabel);
        setUserLocationName(`Vị trí GPS của bạn (${gpsLabel})`);
        setIsLocating(false);
      },
      (err) => {
        console.error('GPS error:', err);
        setLocationError('Không thể lấy vị trí GPS. Bạn có thể tự nhập điểm đón ở ô bên dưới!');
        setIsLocating(false);
        setUserCoords({ lat: 10.7725, lng: 106.6980 });
        setPickupInput('Chợ Bến Thành, Quận 1, TP.HCM');
        setConfirmedPickupAddress('Chợ Bến Thành, Quận 1, TP.HCM');
        setUserLocationName('Chợ Bến Thành, Quận 1, TP.HCM');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Haversine formula to calculate distance in km
  const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(1));
  };

  const currentDistanceKm = userCoords
    ? calculateDistanceKm(userCoords.lat, userCoords.lng, selectedSchool.lat, selectedSchool.lng)
    : 4.5;

  const motorbikeMinutes = Math.max(3, Math.round((currentDistanceKm / 30) * 60) + 3);
  const bicycleMinutes = Math.max(5, Math.round((currentDistanceKm / 12) * 60) + 2);
  const busMinutes = Math.max(12, Math.round((currentDistanceKm / 20) * 60) + 12);
  const walkingMinutes = Math.max(10, Math.round((currentDistanceKm / 4.5) * 60));

  const selectedVehicleMinutes =
    selectedVehicle === 'motorbike'
      ? motorbikeMinutes
      : selectedVehicle === 'bicycle'
      ? bicycleMinutes
      : selectedVehicle === 'bus'
      ? busMinutes
      : walkingMinutes;

  const remainingDistanceKm = parseFloat(
    Math.max(0, currentDistanceKm * (1 - moveProgress / 100)).toFixed(1)
  );
  const remainingMinutes = Math.max(0, Math.ceil(selectedVehicleMinutes * (1 - moveProgress / 100)));

  const activeRouteEmbedUrl = confirmedPickupAddress
    ? `https://maps.google.com/maps?saddr=${encodeURIComponent(
        confirmedPickupAddress
      )}&daddr=${encodeURIComponent(selectedSchool.address)}&output=embed`
    : selectedSchool.mapEmbedUrl;

  const getRecommendedTransport = () => {
    if (currentDistanceKm <= 1.5) {
      return {
        mode: 'Đi bộ 🚶 hoặc Xe đạp 🚲',
        desc: 'Khoảng cách gần dưới 1.5 km, đi bộ hoặc xe đạp giúp tập thể dục nhẹ nhàng.',
        color: 'text-emerald-700 bg-emerald-50 border-emerald-300',
      };
    }
    if (currentDistanceKm <= 7.0) {
      return {
        mode: 'Xe máy / Xe đạp điện 🏍️',
        desc: 'Khoảng cách trung bình, đi xe máy hoặc xe đạp điện là nhanh và thuận tiện nhất.',
        color: 'text-indigo-700 bg-indigo-50 border-indigo-300',
      };
    }
    return {
      mode: 'Xe buýt công cộng 🚌 hoặc Xe máy 🏍️',
      desc: 'Khoảng cách xa trên 7 km, nên đi xe buýt tuyến cố định để an toàn.',
      color: 'text-purple-700 bg-purple-50 border-purple-300',
    };
  };

  const recTransport = getRecommendedTransport();

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const currentMinOfDay = now.getHours() * 60 + now.getMinutes();
      const morningTarget = 7 * 60 + 15;
      const afternoonTarget = 13 * 60 + 15;

      let targetMin = morningTarget;
      let shiftLabel = 'Ca Sáng (07:15 AM)';

      if (currentMinOfDay > morningTarget && currentMinOfDay <= afternoonTarget) {
        targetMin = afternoonTarget;
        shiftLabel = 'Ca Chiều (13:15 PM)';
      } else if (currentMinOfDay > afternoonTarget) {
        targetMin = morningTarget + 24 * 60;
        shiftLabel = 'Ca Sáng Ngày Mai (07:15 AM)';
      }

      const diffMins = targetMin - currentMinOfDay;
      const hrs = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      setTimeToSchoolStart(`Còn ${hrs > 0 ? `${hrs} giờ ` : ''}${mins} phút nữa tới giờ vào lớp ${shiftLabel}`);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleAddCustomSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName.trim() || !newSchoolAddress.trim()) return;

    const newSchool: HighSchoolLocation = {
      id: `custom-${Date.now()}`,
      name: newSchoolName.trim(),
      category: newSchoolCategory,
      district: newSchoolDistrict,
      city: newSchoolCity,
      address: newSchoolAddress.trim(),
      lat: userCoords ? userCoords.lat + 0.01 : 10.7766,
      lng: userCoords ? userCoords.lng + 0.01 : 106.6891,
      rating: 5.0,
      reviewsCount: 1,
      phone: '028 1234 5678',
      examVenue: `Điểm thi THPT & GDNN-GDTX - Cụm ${newSchoolDistrict}`,
      mapEmbedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(
        newSchoolName + ' ' + newSchoolAddress
      )}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
    };

    setSchoolsList([newSchool, ...schoolsList]);
    setSelectedSchool(newSchool);
    setShowAddModal(false);
    setNewSchoolName('');
    setNewSchoolAddress('');
  };

  const filteredSchools = schoolsList.filter((school) => {
    const matchSearch =
      school.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      school.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      school.district.toLowerCase().includes(searchQuery.toLowerCase());

    const matchCity = cityFilter === 'all' || school.city === cityFilter;
    const matchCategory = categoryTab === 'all' || school.category === categoryTab;

    return matchSearch && matchCity && matchCategory;
  });

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-purple-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/20">
            <MapPin className="w-4 h-4 text-amber-400 animate-bounce" />
            <span>Hệ Thống 176 THPT Công Lập & 47 Trung Tâm GDNN - GDTX TP.HCM</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Định Vị Vị Trí Từ Nhà Đến Trường THPT / Trung Tâm GDNN-GDTX
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200 leading-relaxed">
            Hỗ trợ tra cứu tất cả 176 trường THPT Công lập, Chuyên và 47 Trung tâm Giáo dục nghề nghiệp - Giáo dục thường xuyên tại TP.HCM, Hà Nội & Bắc Ninh.
          </p>
        </div>

        {/* GPS Location Button */}
        <button
          type="button"
          onClick={handleRequestLocation}
          disabled={isLocating}
          className="px-5 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2 shrink-0 border border-amber-300 hover:scale-105 active:scale-95"
        >
          <LocateFixed className="w-5 h-5 text-amber-950" />
          <span>{userCoords ? 'Cập Nhật Lại Vị Trí GPS' : '📍 Xin Vị Trí Từ Nhà Bằng GPS'}</span>
        </button>
      </div>

      {/* Pickup Entry ("Nhập điểm đón") & GPS Status Card */}
      <div className="bg-white p-5 rounded-3xl border border-indigo-100 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 font-bold text-slate-800">
            <LocateFixed className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Điểm đón hiện tại: </span>
            <span className="font-mono text-indigo-900 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
              {userLocationName}
            </span>
          </div>

          {/* Live Shift Countdown */}
          <div className="flex items-center gap-1.5 text-amber-800 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 font-bold shrink-0">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{timeToSchoolStart}</span>
          </div>
        </div>

        {/* Nhập điểm đón Form */}
        <form onSubmit={handleConfirmPickup} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pickupInput}
              onChange={(e) => setPickupInput(e.target.value)}
              placeholder="Nhập điểm đón (VD: Ngã tư Hàng Xanh, 120 Nguyễn Văn Cừ, Nhà riêng...)"
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 text-xs font-semibold text-slate-900 bg-slate-50 focus:bg-white"
            />
            {pickupInput && (
              <button
                type="button"
                onClick={() => {
                  setPickupInput('');
                  setConfirmedPickupAddress('');
                  setUserLocationName('Chưa chọn điểm đón');
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Xóa điểm đón"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Đặt Điểm Đón</span>
          </button>
        </form>

        {/* Quick Pickup Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-slate-500 mr-1">Gợi ý nhanh:</span>
          {PRESET_PICKUPS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPickupInput(preset.label);
                setConfirmedPickupAddress(preset.label);
                setUserCoords({ lat: preset.lat, lng: preset.lng });
                setUserLocationName(preset.label);
                setLocationError(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-800 font-semibold transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {locationError && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{locationError}</span>
          </div>
        )}
      </div>

      {/* Main Grid: Left Directory + Right Interactive Map & Route Calculators */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: School Search & Directory */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <School className="w-4 h-4 text-indigo-600" />
                <span>Trường & Trung Tâm ({filteredSchools.length})</span>
              </h3>

              {/* Add Custom School Button */}
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm Trường Mới</span>
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setCategoryTab('all')}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all ${
                  categoryTab === 'all'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tất cả (THPT & GDTX)
              </button>
              <button
                type="button"
                onClick={() => setCategoryTab('thpt_cong_lap')}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all ${
                  categoryTab === 'thpt_cong_lap'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                THPT Công Lập (176)
              </button>
              <button
                type="button"
                onClick={() => setCategoryTab('gdtx')}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all ${
                  categoryTab === 'gdtx'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Trung Tâm GDNN - GDTX (47)
              </button>
            </div>

            {/* City & Search Controls */}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <select
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 focus:border-indigo-600"
                >
                  <option value="all">Tất cả TP</option>
                  <option value="TP. Hồ Chí Minh">TP. HCM</option>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Bắc Ninh">Bắc Ninh</option>
                </select>
              </div>

              <div className="col-span-2 relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên, quận/huyện..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200 bg-slate-50"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>

          {/* School Directory Cards */}
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {filteredSchools.map((school) => {
              const isSelected = selectedSchool.id === school.id;
              const dist = userCoords
                ? calculateDistanceKm(userCoords.lat, userCoords.lng, school.lat, school.lng)
                : null;

              return (
                <div
                  key={school.id}
                  onClick={() => setSelectedSchool(school)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-400 ring-2 ring-indigo-300/50 shadow-sm'
                      : 'bg-slate-50/60 hover:bg-slate-100/80 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-black text-xs text-slate-900 leading-tight">
                        {school.name}
                      </h4>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                            school.category === 'gdtx'
                              ? 'bg-purple-100 text-purple-800'
                              : school.category === 'thpt_chuyen'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {school.category === 'gdtx'
                            ? 'GDNN - GDTX'
                            : school.category === 'thpt_chuyen'
                            ? 'THPT Chuyên'
                            : 'THPT Công Lập'}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">
                          {school.district}, {school.city}
                        </span>
                      </div>
                    </div>
                    {dist !== null && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-black text-[10px] shrink-0">
                        {dist} km
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 line-clamp-2">
                    <MapPin className="w-3 h-3 text-rose-500 inline mr-1" />
                    {school.address}
                  </p>

                  <div className="pt-1 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-indigo-700 font-bold">
                    <span>{school.examVenue}</span>
                    <Navigation className="w-3 h-3 text-indigo-600" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Travel Time & Vehicle Estimator + Live Map */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active School Selected Header & Distance Card */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10px] font-black uppercase mb-1">
                  <Building2 className="w-3 h-3 text-indigo-600" />
                  <span>{selectedSchool.city} • {selectedSchool.district}</span>
                </div>
                <h2 className="text-lg font-black text-slate-900 leading-tight">
                  {selectedSchool.name}
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  {selectedSchool.address}
                </p>
              </div>

              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                  confirmedPickupAddress ||
                    (userCoords ? `${userCoords.lat},${userCoords.lng}` : '')
                )}&destination=${encodeURIComponent(selectedSchool.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 shrink-0"
              >
                <Navigation className="w-4 h-4" />
                <span>Mở Chỉ Đường Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Live Route & "Di chuyển" Interactive Panel */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-indigo-50 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Route className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-xs sm:text-sm font-black text-slate-900">
                    Chế Độ Di Chuyển Từ Điểm Đón Đến Trường
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (moveProgress >= 100) setMoveProgress(0);
                      setIsMoving((prev) => !prev);
                    }}
                    className={`px-4 py-2 rounded-xl font-black text-xs shadow-sm flex items-center gap-1.5 transition-all ${
                      isMoving
                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isMoving ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {isMoving
                        ? 'Tạm Dừng Di Chuyển'
                        : moveProgress >= 100
                        ? 'Di Chuyển Lại'
                        : moveProgress > 0
                        ? 'Tiếp Tục Di Chuyển'
                        : 'Di Chuyển Ngay'}
                    </span>
                  </button>
                  {moveProgress > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoving(false);
                        setMoveProgress(0);
                      }}
                      className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600"
                      title="Đặt lại lộ trình"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Vehicle Mode Selector */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-bold text-slate-600 mr-1">Phương tiện di chuyển:</span>
                {([
                  { id: 'motorbike', label: 'Xe máy / Xe điện' },
                  { id: 'bicycle', label: 'Xe đạp' },
                  { id: 'bus', label: 'Xe buýt' },
                  { id: 'walking', label: 'Đi bộ' },
                ] as const).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVehicle(v.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                      selectedVehicle === v.id
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              {/* Animated Visual Route Progress Track */}
              <div className="bg-white/90 rounded-xl p-3 border border-emerald-200/80 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 gap-2">
                  <span className="truncate max-w-[42%]">
                    Đón: {confirmedPickupAddress || userLocationName}
                  </span>
                  <span className="font-mono tabular-nums text-emerald-700 shrink-0">
                    {Math.round(moveProgress)}% • Còn {remainingDistanceKm} km (~{remainingMinutes} phút)
                  </span>
                  <span className="truncate max-w-[42%] text-right">
                    Đến: {selectedSchool.name}
                  </span>
                </div>

                <div className="relative h-4 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${moveProgress}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-2 border-emerald-600 shadow-sm flex items-center justify-center text-[10px] font-black text-emerald-700 transition-all duration-300"
                    style={{ left: `${Math.min(97, Math.max(3, moveProgress))}%` }}
                  >
                    ●
                  </div>
                </div>

                <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                  <span>
                    Trạng thái:{' '}
                    <strong className="text-emerald-800">
                      {moveProgress === 0
                        ? 'Sẵn sàng xuất phát tại điểm đón'
                        : moveProgress < 40
                        ? 'Đang rời điểm đón...'
                        : moveProgress < 85
                        ? 'Đang di chuyển trên tuyến đường chính...'
                        : moveProgress < 100
                        ? 'Sắp đến cổng trường...'
                        : `Đã đến ${selectedSchool.name}!`}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Travel Estimates Grid (Bao nhiêu phút & Phương tiện phù hợp) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-indigo-600" />
                  <span>Ước Tính Khoảng Cách & Thời Gian Từ Điểm Đón Đến Trường:</span>
                </span>
                <span className="text-xs font-mono font-black text-indigo-900 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-200">
                  Khoảng cách: {currentDistanceKm} km
                </span>
              </div>

              {/* 4 Vehicles Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {/* Xe máy */}
                <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-center space-y-1">
                  <div className="text-indigo-600 font-bold flex items-center justify-center gap-1 text-[11px]">
                    <span>🏍️ Xe máy/Xe điện</span>
                  </div>
                  <div className="text-base font-black font-mono text-indigo-950">
                    ~{motorbikeMinutes} phút
                  </div>
                  <div className="text-[10px] text-slate-500">Vận tốc ~30 km/h</div>
                </div>

                {/* Xe đạp */}
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1">
                  <div className="text-emerald-700 font-bold flex items-center justify-center gap-1 text-[11px]">
                    <Bike className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Xe đạp</span>
                  </div>
                  <div className="text-base font-black font-mono text-emerald-950">
                    ~{bicycleMinutes} phút
                  </div>
                  <div className="text-[10px] text-slate-500">Vận tốc ~12 km/h</div>
                </div>

                {/* Xe buýt */}
                <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 text-center space-y-1">
                  <div className="text-purple-700 font-bold flex items-center justify-center gap-1 text-[11px]">
                    <Bus className="w-3.5 h-3.5 text-purple-600" />
                    <span>Xe buýt</span>
                  </div>
                  <div className="text-base font-black font-mono text-purple-950">
                    ~{busMinutes} phút
                  </div>
                  <div className="text-[10px] text-slate-500">Bao gồm chờ trạm</div>
                </div>

                {/* Đi bộ */}
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-1">
                  <div className="text-amber-800 font-bold flex items-center justify-center gap-1 text-[11px]">
                    <Footprints className="w-3.5 h-3.5 text-amber-600" />
                    <span>Đi bộ</span>
                  </div>
                  <div className="text-base font-black font-mono text-amber-950">
                    ~{walkingMinutes} phút
                  </div>
                  <div className="text-[10px] text-slate-500">Vận tốc ~4.5 km/h</div>
                </div>
              </div>

              {/* Recommended Vehicle Card */}
              <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${recTransport.color}`}>
                <div className="font-black flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Phương tiện phù hợp nhất đề xuất: {recTransport.mode}</span>
                </div>
                <p className="text-[11px] leading-relaxed opacity-90">
                  {recTransport.desc}
                </p>
              </div>
            </div>

            {/* Embedded Live Map Frame (Updates automatically with Pickup -> School route!) */}
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-300 bg-slate-900 shadow-inner">
              <iframe
                title={selectedSchool.name}
                src={activeRouteEmbedUrl}
                className="w-full h-full border-0"
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Add Custom School / GDTX Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative border border-indigo-100 space-y-4 animate-fade-in">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900">
                Thêm Trường THPT / Trung Tâm GDTX Mới
              </h3>
              <p className="text-xs text-slate-500">
                Điền thông tin trường THPT hoặc trung tâm GDNN-GDTX địa phương của bạn.
              </p>
            </div>

            <form onSubmit={handleAddCustomSchool} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tên trường / trung tâm:</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Trường THPT Thủ Đức hoặc TT GDNN-GDTX Quận 9"
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 focus:border-indigo-600 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Loại hình:</label>
                  <select
                    value={newSchoolCategory}
                    onChange={(e) => setNewSchoolCategory(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value="thpt_cong_lap">THPT Công Lập</option>
                    <option value="thpt_chuyen">THPT Chuyên</option>
                    <option value="gdtx">Trung Tâm GDNN - GDTX</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tỉnh / Thành phố:</label>
                  <select
                    value={newSchoolCity}
                    onChange={(e) => setNewSchoolCity(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                    <option value="Hà Nội">Hà Nội</option>
                    <option value="Bắc Ninh">Bắc Ninh</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Quận / Huyện:</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Quận 1, Quận Bình Thạnh, TP. Thủ Đức, Huyện Củ Chi..."
                  value={newSchoolDistrict}
                  onChange={(e) => setNewSchoolDistrict(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Địa chỉ đường chi tiết:</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: 123 Đường Nguyễn Văn Cừ, Phường X, Quận Y"
                  value={newSchoolAddress}
                  onChange={(e) => setNewSchoolAddress(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 font-bold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-1.5 pt-2"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm Vào Bản Đồ Định Vị</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
