import React, { useState } from 'react';
import { MapPin, UserPlus, Users } from 'lucide-react';
import type { UserRole } from '../types/kpi';
import type { AppUser, TrackingLocation } from '../types/tracking';
import { USER_ROLES } from '../utils/permissions';
import { simplifyName } from '../utils/productTracking';

interface UsersAndLocationsProps {
  users: AppUser[];
  currentUserId: string;
  locations: TrackingLocation[];
  onAddUser: (name: string, role: UserRole) => void;
  onChangeUser: (userId: string, patch: Partial<Pick<AppUser, 'role' | 'active'>>) => void;
  onAddLocation: (name: string, type: TrackingLocation['type']) => void;
  onToggleLocation: (locationId: string) => void;
}

const inputClass =
  'text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-[#4A0E17]';
const addButton =
  'px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer';

const sameName = (a: string, b: string) => simplifyName(a) === simplifyName(b);

export const UsersAndLocations: React.FC<UsersAndLocationsProps> = ({
  users,
  currentUserId,
  locations,
  onAddUser,
  onChangeUser,
  onAddLocation,
  onToggleLocation,
}) => (
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
    {/* Users */}
    <section className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
      <PanelHeader
        icon={<Users className="w-4 h-4 text-[#E1251B]" aria-hidden />}
        title="Users"
        text="You cannot change your own role or switch yourself off"
      />
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
          <tr>
            <th className="text-left font-semibold py-2.5 px-5">Name</th>
            <th className="text-left font-semibold py-2.5 px-3">Role</th>
            <th className="text-left font-semibold py-2.5 px-3">Active</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            return (
              <tr key={user.id}>
                <td className="py-2.5 px-5 font-medium text-slate-900">
                  {user.name}
                  {isSelf && <span className="text-slate-500 font-normal"> (you)</span>}
                </td>
                <td className="py-2.5 px-3">
                  <select
                    aria-label={`Role of ${user.name}`}
                    value={user.role}
                    disabled={isSelf}
                    onChange={(e) => onChangeUser(user.id, { role: e.target.value as UserRole })}
                    className={`${inputClass} py-1.5 disabled:bg-slate-50 disabled:text-slate-500`}
                  >
                    {USER_ROLES.map((role) => (
                      <option key={role}>{role}</option>
                    ))}
                  </select>
                </td>
                <td className="py-2.5 px-3">
                  <input
                    type="checkbox"
                    aria-label={`${user.name} is active`}
                    checked={user.active}
                    disabled={isSelf}
                    onChange={(e) => onChangeUser(user.id, { active: e.target.checked })}
                    className="accent-[#4A0E17] w-4 h-4 cursor-pointer disabled:cursor-not-allowed"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <AddForm
        label="New user name"
        placeholder="Full name"
        options={USER_ROLES}
        optionLabel="Role of the new user"
        initialOption="Engineer"
        buttonText="Add user"
        icon={<UserPlus className="w-4 h-4" aria-hidden />}
        isTaken={(name) => users.some((u) => sameName(u.name, name))}
        onAdd={onAddUser}
      />
    </section>

    {/* Locations */}
    <section className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
      <PanelHeader
        icon={<MapPin className="w-4 h-4 text-[#E1251B]" aria-hidden />}
        title="Plants and Destinations"
        text="Places used for “Sent from” and “Sent to”. Switched-off places cannot be used for new products"
      />
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
          <tr>
            <th className="text-left font-semibold py-2.5 px-5">Name</th>
            <th className="text-left font-semibold py-2.5 px-3">Type</th>
            <th className="text-left font-semibold py-2.5 px-3">Active</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {locations.map((l) => (
            <tr key={l.id}>
              <td className="py-2.5 px-5 font-medium text-slate-900">{l.name}</td>
              <td className="py-2.5 px-3 text-slate-600">{l.type}</td>
              <td className="py-2.5 px-3">
                <input
                  type="checkbox"
                  aria-label={`${l.name} is active`}
                  checked={l.active}
                  onChange={() => onToggleLocation(l.id)}
                  className="accent-[#4A0E17] w-4 h-4 cursor-pointer"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <AddForm
        label="New place name"
        placeholder="Place name"
        options={['Destination', 'Plant'] satisfies TrackingLocation['type'][]}
        optionLabel="Type of the new place"
        initialOption="Destination"
        buttonText="Add place"
        icon={<MapPin className="w-4 h-4" aria-hidden />}
        isTaken={(name, type) =>
          locations.some((l) => l.type === type && sameName(l.name, name))
        }
        onAdd={onAddLocation}
      />
    </section>
  </div>
);

const PanelHeader: React.FC<{ icon: React.ReactNode; title: string; text: string }> = ({
  icon,
  title,
  text,
}) => (
  <div className="px-5 py-3.5 border-b border-slate-200">
    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
      {icon}
      {title}
    </h2>
    <p className="text-xs text-slate-500">{text}</p>
  </div>
);

interface AddFormProps<T extends string> {
  label: string;
  placeholder: string;
  options: readonly T[];
  optionLabel: string;
  initialOption: T;
  buttonText: string;
  icon: React.ReactNode;
  isTaken: (name: string, option: T) => boolean;
  onAdd: (name: string, option: T) => void;
}

function AddForm<T extends string>({
  label,
  placeholder,
  options,
  optionLabel,
  initialOption,
  buttonText,
  icon,
  isTaken,
  onAdd,
}: AddFormProps<T>) {
  const [name, setName] = useState('');
  const [option, setOption] = useState<T>(initialOption);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError('Enter a name.');
        if (isTaken(name, option)) return setError(`${name.trim()} is already in the list.`);
        onAdd(name.trim(), option);
        setName('');
        setError(null);
      }}
      className="px-5 py-4 border-t border-slate-200 bg-slate-50"
    >
      <div className="flex flex-wrap gap-2">
        <input
          aria-label={label}
          placeholder={placeholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${inputClass} flex-1 min-w-40`}
        />
        <select
          aria-label={optionLabel}
          value={option}
          onChange={(e) => setOption(e.target.value as T)}
          className={inputClass}
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <button type="submit" className={`${addButton} inline-flex items-center gap-1.5`}>
          {icon}
          {buttonText}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
