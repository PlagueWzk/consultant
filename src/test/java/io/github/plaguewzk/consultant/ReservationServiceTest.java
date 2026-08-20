package io.github.plaguewzk.consultant;

import io.github.plaguewzk.consultant.pojo.Reservation;
import io.github.plaguewzk.consultant.service.ReservationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDateTime;

/**
 * Created on 2026/8/19 17:29
 *
 * @author PlagueWZK
 */
@SpringBootTest
public class ReservationServiceTest {
    @Autowired
    private ReservationService reservationService;

    @Test
    void testInsert() {
        Reservation reservation = new Reservation(null, "小王", "男", "1580000000", LocalDateTime.now(), "江苏省", 580);
        reservationService.insert(reservation);
    }

    @Test
    void testFindById() {
        Reservation reservation = reservationService.findByPhone("1580000000");
    }
}
