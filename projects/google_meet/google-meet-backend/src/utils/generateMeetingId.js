import { v4 as uuidv4 } from 'uuid';

export const generateMeetingId = () => {
  const raw = uuidv4().replace(/-/g, '').toLowerCase();
  return `${raw.slice(0, 3)}-${raw.slice(3, 7)}-${raw.slice(7, 10)}`;
};
