// Days a delivery challan has been waiting, counted from when its call was completed.
const DAY = 86400000;
export const dcAgeDays = call => {
  const since = call.completedAt || call.createdAt;
  return since ? Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / DAY)) : 0;
};
