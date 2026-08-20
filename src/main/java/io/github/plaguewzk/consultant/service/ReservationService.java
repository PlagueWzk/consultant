package io.github.plaguewzk.consultant.service;

import io.github.plaguewzk.consultant.mapper.ReservationMapper;
import io.github.plaguewzk.consultant.pojo.Reservation;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Created on 2026/8/19 17:26
 *
 * @author PlagueWZK
 */
@Service
public class ReservationService {
    @Autowired
    private ReservationMapper reservationMapper;

    public void insert(Reservation reservation) {
        reservationMapper.insert(reservation);
    }

    public Reservation findByPhone(String phone) {
        return reservationMapper.findByPhone(phone);
    }
}
