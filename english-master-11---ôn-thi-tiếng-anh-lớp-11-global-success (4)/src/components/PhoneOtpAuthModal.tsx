import React, { useState } from 'react';
import { Phone, ShieldCheck, KeyRound, CheckCircle2, X, RefreshCw, Send } from 'lucide-react';
import { StudentProfile } from '../types';
import { saveStudentProfile } from '../services/storage';

interface PhoneOtpAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile;
  onRefreshProfile: () => void;
}

export const PhoneOtpAuthModal: React.FC<PhoneOtpAuthModalProps> = ({
  isOpen,
  onClose,
  profile,
  onRefreshProfile,
}) => {
  const [phoneInput, setPhoneInput] = useState<string>(profile.phone || '');
  const [step, setStep] = useState<'input_phone' | 'enter_otp' | 'verified'>('input_phone');
  const [generatedOtp, setGeneratedOtp] = useState<string>('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Generate a random 4-digit OTP code (mã OTP 4 số ngẫu nhiên)
  const generateRandom4DigitOtp = (): string => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    return code;
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneInput.replace(/\s+/g, '');
    if (!/^(0[3|5|7|8|9])[0-9]{8}$/.test(cleanPhone) && cleanPhone.length !== 10) {
      setOtpError('Vui lòng nhập số điện thoại hợp lệ tại Việt Nam (10 chữ số, ví dụ 0912345678).');
      return;
    }

    setOtpError(null);
    const newOtp = generateRandom4DigitOtp();
    setGeneratedOtp(newOtp);
    setOtpDigits(['', '', '', '']);
    setStep('enter_otp');

    // Show simulated OTP notification banner
    setToastMessage(`[MÔ PHỎNG SMS OTP] Mã xác thực ngẫu nhiên 4 số của bạn là: ${newOtp}`);
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const nextDigits = [...otpDigits];
    nextDigits[index] = value.slice(-1);
    setOtpDigits(nextDigits);

    // Auto-focus next input box if available
    if (value && index < 3) {
      const nextInput = document.getElementById(`otp-digit-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleVerifyOtp = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const enteredCode = otpDigits.join('');
    if (enteredCode.length !== 4) {
      setOtpError('Vui lòng nhập đủ 4 chữ số OTP.');
      return;
    }

    if (enteredCode === generatedOtp) {
      setOtpError(null);
      const updated: StudentProfile = {
        ...profile,
        phone: phoneInput.trim(),
        isPhoneVerified: true,
      };
      saveStudentProfile(updated);
      onRefreshProfile();
      setStep('verified');
      setToastMessage('Xác thực số điện thoại thành công!');
    } else {
      setOtpError(`Mã OTP 4 số không chính xác. Mã đúng là ${generatedOtp}. Vui lòng thử lại!`);
    }
  };

  const handleResendOtp = () => {
    const newOtp = generateRandom4DigitOtp();
    setGeneratedOtp(newOtp);
    setOtpDigits(['', '', '', '']);
    setOtpError(null);
    setToastMessage(`[MÔ PHỎNG SMS OTP] Mã OTP mới 4 số của bạn là: ${newOtp}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative border border-indigo-100 animate-fade-in space-y-6">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-inner">
            {step === 'verified' ? (
              <ShieldCheck className="w-9 h-9 text-emerald-600" />
            ) : (
              <Phone className="w-8 h-8 text-indigo-600" />
            )}
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {step === 'verified'
              ? 'Số Điện Thoại Đã Được Xác Thực'
              : 'Xác Thực Tài Khoản Bằng SĐT'}
          </h2>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            {step === 'verified'
              ? 'Tài khoản của bạn đã được liên kết số điện thoại an toàn và đồng bộ dữ liệu ELO.'
              : 'Nhập số điện thoại để nhận mã xác thực OTP ngẫu nhiên 4 số bảo mật.'}
          </p>
        </div>

        {/* Toast simulated SMS */}
        {toastMessage && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 text-xs font-bold flex items-start gap-2 shadow-xs">
            <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{toastMessage}</span>
            </div>
          </div>
        )}

        {/* Step 1: Input Phone Number */}
        {step === 'input_phone' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Số điện thoại của học sinh (10 số):
              </label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="0912345678"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200 text-sm font-bold font-mono text-slate-900"
                  required
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            {otpError && (
              <div className="text-xs text-rose-600 font-bold bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                {otpError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Gửi Mã OTP 4 Số Ngẫu Nhiên</span>
            </button>
          </form>
        )}

        {/* Step 2: Enter 4-Digit OTP */}
        {step === 'enter_otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="text-center space-y-1">
              <span className="text-xs text-slate-600">Đã gửi mã OTP 4 số đến số điện thoại:</span>
              <div className="font-mono font-black text-indigo-700 text-sm">{phoneInput}</div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 text-center mb-2">
                Nhập mã OTP (4 chữ số):
              </label>
              <div className="flex items-center justify-center gap-3">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    id={`otp-digit-${idx}`}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                    className="w-12 h-14 text-center text-xl font-black font-mono border-2 border-indigo-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-300 rounded-xl bg-indigo-50/50"
                  />
                ))}
              </div>
            </div>

            {otpError && (
              <div className="text-xs text-rose-600 font-bold bg-rose-50 p-2.5 rounded-xl border border-rose-200 text-center">
                {otpError}
              </div>
            )}

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setStep('input_phone')}
                className="text-slate-500 hover:text-slate-800 font-bold"
              >
                ← Đổi số điện thoại
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Gửi lại mã OTP
              </button>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Xác Nhận Mã OTP 4 Số</span>
            </button>
          </form>
        )}

        {/* Step 3: Verified Status */}
        {step === 'verified' && (
          <div className="space-y-4 text-center">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1">
              <div className="text-xs text-emerald-800 font-bold">Số điện thoại đã xác minh:</div>
              <div className="text-base font-mono font-black text-emerald-900">{profile.phone || phoneInput}</div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-black text-[10px] mt-1">
                <CheckCircle2 className="w-3 h-3" />
                XÁC THỰC OTP 4 SỐ THÀNH CÔNG
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
            >
              Đóng Cửa Sổ
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
