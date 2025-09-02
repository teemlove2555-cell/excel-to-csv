
import data from '../../../../public/data.json';

interface Appointment {
  name: string;
  appointmentDate: string;
  appointmentTime: string;
}

const appointmentsData: Appointment[] = data;

export default function AppointmentsPage() {
  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">รายการนัดหมาย</h1>
      <div className="space-y-8">
        {appointmentsData.map((item, index) => (
          <div key={index} className="border p-6 rounded-lg shadow-md bg-card">
            <p className="text-lg text-card-foreground">
              เรียน คุณ <span className="font-semibold text-primary">{item.name}</span>
            </p>
            <p className="mt-2 text-muted-foreground">
              ขอแจ้งให้ทราบว่าการนัดหมายครั้งต่อไปคือวันที่ <span className="font-medium text-blue-600">{item.appointmentDate}</span>
              {' '}เวลา <span className="font-medium text-blue-600">{item.appointmentTime}</span> น.
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
