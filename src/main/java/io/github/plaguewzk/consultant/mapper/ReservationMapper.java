package io.github.plaguewzk.consultant.mapper;

import io.github.plaguewzk.consultant.pojo.Reservation;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

/**
 * Created on 2026/8/19 17:17
 *
 * @author PlagueWZK
 */

@Mapper
public interface ReservationMapper {
    @Insert("insert into volunteer.reservation(name, gender, phone, communication_time, province, estimated_score) values(#{name}, #{gender},#{phone},#{communicationTime},#{province},#{estimatedScore})")
    void insert(Reservation reservation);

    @Select("select * from volunteer.reservation where phone=#{phone}")
    Reservation findByPhone(String phone);
}
